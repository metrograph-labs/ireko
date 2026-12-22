/**
 * The strategy `force` arranges the children with a force-directed relaxation (`relaxForces`): a network with no
 * hierarchy. The children repel each other, and each extra edge between two children is a spring. The relaxation
 * moves the extent of each child, so no two subtrees overlap.
 *
 * The start is a grid, row by row from the top left. The option `start` sets the order of the children in the grid.
 * - With `id` (the default), the order is the order of the identifiers. Thus the result does not depend on the order of the children.
 *   A new name that keeps the order of the identifiers gives the same positions.
 * - With `order`, the order is the order of the children. Thus a caller can put its first children near the top left.
 *
 * With the option `aspect`, the content gets approximately the shape that a caller asks for, for example the shape of a screen.
 * The start grid then has that shape. The relaxation operates on extents with a scaled height, and the strategy divides each y by the scale.
 * A short search moves the scale to the target, and keeps the layout with the nearest shape. The margin stays the same.
 */
import { at } from "../at.ts";
import { relaxForces, type RelaxEdge, type RelaxNode } from "../relax.ts";
import { defineStrategy, type Strategy } from "../strategy.ts";
import { forceDeclaration, type ForceOptions } from "./force-options.ts";

/** The shape that the forces give with no target: the width divided by the height. The measure gave 0.84 to 1.15 at 8 to 200 children. */
const FREE_SHAPE = 1.1;

/** The search stops when the shape and the target have this ratio or less. */
const NEAR = 1.2;

/** This function puts a value in the limits `least` and `most`. */
const limit = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** The order of two identifiers: the order of their UTF-16 code units. */
const byId = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** The strategy `force`. */
export const force: Strategy<ForceOptions> = defineStrategy<ForceOptions>({
  ...forceDeclaration,
  arrange({ mode, self, children, options, gap, edges = [] }) {
    const k = children.length;
    if (k === 0) return mode === "nested" ? { offsets: [], content: { x: 0, y: 0, width: 0, height: 0 } } : { offsets: [], direction: "down" };
    const margin = options.margin > 0 ? options.margin : gap;
    const springLength = options.springLength > 0 ? options.springLength : (2 * children.reduce((sum, c) => sum + Math.max(c.extent.width, c.extent.height), 0)) / k;
    const repulsion = options.repulsion > 0 ? options.repulsion : springLength * springLength;

    // The start: a grid in the order of the option start, with cells as large as the largest extent and the margin.
    // With a target, the grid has the shape of the target. The grid is also the bound: no child goes past its width.
    const listed = children.map((c, i) => ({ id: c.id, i }));
    const order = options.start === "order" ? listed : listed.toSorted((a, b) => byId(a.id, b.id));
    const cellW = Math.max(...children.map((c) => c.extent.width)) + margin;
    const gridH = Math.max(...children.map((c) => c.extent.height)) + margin;
    const aim = options.aspect;
    const columns = aim > 0 && cellW > 0 ? limit(Math.ceil(Math.sqrt((k * aim * gridH) / cellW)), 1, k) : Math.ceil(Math.sqrt(k));
    const rows = Math.ceil(k / columns);
    const springs: RelaxEdge[] = edges.map((e) => ({ from: at(children, e.from).id, to: at(children, e.to).id, strength: options.strength }));

    // One layout. The scale multiplies each height together with its margin, so the margin is there after the division too.
    const arrangeAt = (scale: number) => {
      const tall = (height: number): number => (scale === 1 ? height : Math.max(0, (height + margin) * scale - margin));
      const cellH = Math.max(...children.map((c) => tall(c.extent.height))) + margin;
      const nodes: RelaxNode[] = order.map(({ id, i }, place) => {
        const extent = at(children, i).extent;
        return { id, rect: { x: (place % columns) * cellW, y: Math.floor(place / columns) * cellH, width: extent.width, height: tall(extent.height) } };
      });
      const placed = relaxForces(nodes, springs, {
        iterations: options.iterations,
        springLength,
        repulsion,
        margin,
        inset: 0,
        theta: options.theta,
        bound: { width: columns * cellW, height: rows * cellH },
      });
      // The extents start at (0, 0). The offset of a child is the corner of its box, not of its extent.
      const corners = children.map((c) => {
        const { x, y } = placed.get(c.id) ?? { x: 0, y: 0 };
        return { x, y: y / scale };
      });
      const left = Math.min(...corners.map((p) => p.x)), top = Math.min(...corners.map((p) => p.y));
      const width = Math.max(...children.map((c, i) => at(corners, i).x - left + c.extent.width));
      const height = Math.max(...children.map((c, i) => at(corners, i).y - top + c.extent.height));
      return { corners, left, top, width, height, shape: Math.max(1, width) / Math.max(1, height) };
    };

    let scale = aim > 0 ? limit(aim / FREE_SHAPE, 1, 3) : 1;
    let best = arrangeAt(scale), last = best;
    const off = (shape: number): number => (aim > 0 ? Math.max(shape / aim, aim / shape) : 1);
    for (let round = 1; round < options.rounds && off(best.shape) > NEAR; round++) {
      const next = limit((scale * aim) / last.shape, 0.2, 8);
      // A scale at a limit gives the layout of the round before.
      if (next === scale) break;
      scale = next;
      last = arrangeAt(scale);
      if (off(last.shape) < off(best.shape)) best = last;
    }
    const { corners, left, top, width, height } = best;
    if (mode === "nested") {
      const offsets = children.map((c, i) => ({ x: at(corners, i).x - left - c.extent.x, y: at(corners, i).y - top - c.extent.y }));
      return { offsets, content: { x: 0, y: 0, width, height } };
    }
    // In the linked mode, the children go below the node, at the middle.
    const dx = (self.width - width) / 2 - left, dy = self.height + (options.distance > 0 ? options.distance : 1.5 * gap) - top;
    const offsets = children.map((c, i) => ({ x: at(corners, i).x + dx - c.extent.x, y: at(corners, i).y + dy - c.extent.y }));
    return { offsets, direction: "down" };
  },
});
