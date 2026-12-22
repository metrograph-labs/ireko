/**
 * The strategy `columns` puts the children in balanced columns (a masonry layout). Each child goes to the column
 * that is the shortest at that time, so the columns end at approximately the same height.
 *
 * With the column count 0, the strategy picks the count from the sizes of the children, not from their number.
 * It picks the count that gives the shape (the width over the height) nearest to the option `shape`.
 * Thus a container of tall children and a container of wide children both come near the same shape.
 */
import { at } from "../at.ts";
import type { MeasuredChild } from "../strategy.ts";
import { defineStrategy, type Strategy } from "../strategy.ts";
import { DIRECTION } from "./side.ts";

/** The options of the strategy `columns`. */
export interface ColumnsOptions {
  /** The number of columns. The value 0 picks the number that gives the shape nearest to `shape`. */
  readonly columns: number;
  /** The target shape of the columns: the width over the height. The value 1 is a square. */
  readonly shape: number;
  /** The horizontal place of a child in its column. */
  readonly justify: "start" | "center" | "end";
  /** In the linked mode, the side of the node where the children go. */
  readonly side: "bottom" | "top" | "left" | "right";
  /** In the linked mode, the distance between the node and its children. The value 0 means 1.5 times the gap. */
  readonly distance: number;
}

/** The columns of one count: the place of each child box, and the size of all columns. */
interface Packing {
  readonly offsets: readonly { readonly x: number; readonly y: number }[];
  readonly width: number;
  readonly height: number;
}

/** The strategy `columns`. */
export const columns: Strategy<ColumnsOptions> = defineStrategy<ColumnsOptions>({
  type: "columns",
  description: "The columns strategy puts each child in the shortest column, and picks the column count that gives a target shape.",
  options: {
    columns: { type: "number", default: 0, min: 0, integer: true, description: "The number of columns. With 0, the strategy picks the number that gives the shape nearest to the target." },
    shape: { type: "number", default: 1, min: 0.01, max: 100, description: "The target shape of the columns: the width over the height. The value 1 is a square." },
    justify: { type: "enum", values: ["start", "center", "end"], default: "start", description: "The horizontal place of a child in its column." },
    side: { type: "enum", values: ["bottom", "top", "left", "right"], default: "bottom", description: "In the linked mode, the side of the node where the children go." },
    distance: { type: "number", default: 0, min: 0, description: "In the linked mode, the distance between the node and its children. The value 0 means 1.5 times the gap." },
  },
  arrange({ mode, self, children, options, gap }) {
    const packing = children.length === 0 ? { offsets: [], width: 0, height: 0 } : pick(children, options, gap);
    if (mode === "nested") return { offsets: packing.offsets, content: { x: 0, y: 0, width: packing.width, height: packing.height } };
    const distance = options.distance > 0 ? options.distance : 1.5 * gap;
    const origin = originOf(options.side, self, packing, distance);
    return { offsets: packing.offsets.map((o) => ({ x: o.x + origin.x, y: o.y + origin.y })), direction: DIRECTION[options.side] };
  },
});

/**
 * This function gives the packing of the column count of the options, or of the count with the shape nearest to the
 * target. It examines the counts near the count that the total area gives. Of two counts with the same error, the
 * smaller count wins, so the result does not depend on the order of the search.
 */
function pick(children: readonly MeasuredChild[], options: ColumnsOptions, gap: number): Packing {
  const n = children.length;
  if (options.columns > 0) return pack(children, Math.min(options.columns, n), options.justify, gap);
  let area = 0;
  let widths = 0;
  for (const c of children) {
    area += (c.extent.width + gap) * (c.extent.height + gap);
    widths += c.extent.width + gap;
  }
  // The width of a square area of the target shape, over the mean width of a child, is a first count.
  const first = widths > 0 ? Math.sqrt(area * options.shape) / (widths / n) : 1;
  const from = Math.max(1, Math.floor(first / 2));
  const to = Math.min(n, Math.max(from, Math.ceil(first * 2) + 1));
  let best: Packing | undefined;
  let bestError = Infinity;
  for (let k = from; k <= to; k += 1) {
    const p = pack(children, k, options.justify, gap);
    const error = shapeError(p, options.shape);
    if (error < bestError - 1e-9) {
      best = p;
      bestError = error;
    }
  }
  return best ?? pack(children, 1, options.justify, gap);
}

/** This function gives the distance between the shape of a packing and the target, as the size of a log ratio. */
function shapeError(p: Packing, target: number): number {
  if (p.width <= 0 || p.height <= 0) return p.width === p.height ? 0 : Infinity;
  return Math.abs(Math.log(p.width / p.height / target));
}

/**
 * This function puts the children in `k` columns. Each child goes to the shortest column, and to the first of the
 * shortest columns on a tie. A column is as wide as the widest extent in it. The function places the extents, so a
 * subtree of a child does not overlap a subtree of a different child.
 */
function pack(children: readonly MeasuredChild[], k: number, justify: ColumnsOptions["justify"], gap: number): Packing {
  const tops = Array.from({ length: k }, () => 0);
  const widths = Array.from({ length: k }, () => 0);
  const column: number[] = [];
  const top: number[] = [];
  for (const c of children) {
    let shortest = 0;
    for (let j = 1; j < k; j += 1) if (at(tops, j) < at(tops, shortest)) shortest = j;
    column.push(shortest);
    top.push(at(tops, shortest));
    tops[shortest] = at(tops, shortest) + c.extent.height + gap;
    widths[shortest] = Math.max(at(widths, shortest), c.extent.width);
  }
  const lefts: number[] = [];
  let x = 0;
  for (let j = 0; j < k; j += 1) {
    lefts.push(x);
    // A column with no child takes no space.
    if (at(widths, j) > 0 || at(tops, j) > 0) x += at(widths, j) + gap;
  }
  const width = Math.max(0, x - gap);
  const height = Math.max(0, ...tops.map((t) => t - gap));
  const offsets = children.map((c, i) => {
    const j = at(column, i);
    const room = at(widths, j) - c.extent.width;
    const move = justify === "center" ? room / 2 : justify === "end" ? room : 0;
    return { x: at(lefts, j) + move - c.extent.x, y: at(top, i) - c.extent.y };
  });
  return { offsets, width, height };
}

/** This function gives the top-left corner of the columns in the linked mode, relative to the node box. */
function originOf(side: ColumnsOptions["side"], self: { readonly width: number; readonly height: number }, p: Packing, distance: number): { x: number; y: number } {
  switch (side) {
    case "bottom":
      return { x: self.width / 2 - p.width / 2, y: self.height + distance };
    case "top":
      return { x: self.width / 2 - p.width / 2, y: -distance - p.height };
    case "right":
      return { x: self.width + distance, y: self.height / 2 - p.height / 2 };
    case "left":
      return { x: -distance - p.width, y: self.height / 2 - p.height / 2 };
  }
}
