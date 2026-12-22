/**
 * The strategy `layers` puts the children in layers, in the direction of the edges between them: a flowchart.
 *
 * It is a small layered layout. It turns the edges of each cycle around. It gives each child the layer of its longest
 * path from a source. A long edge gets a virtual node in each layer that it goes through. The barycenter ordering keeps
 * the order with the fewest crossings (`crossings.ts`). Each layer is as deep as its deepest extent, and the
 * extents in a layer keep the gap, so no two subtrees overlap.
 *
 * With the option `lanes`, the children with the same value of a field are in one band across the flow. The layers stay
 * the layers of all children, so an edge between two lanes also goes forward. The ordering then works in each lane.
 */
import { at } from "../at.ts";
import { defineStrategy, type ChildEdge, type LaneArea, type MeasuredChild, type Strategy } from "../strategy.ts";
import { orderLayers, PASSES } from "./crossings.ts";
import { DIRECTION, type Side } from "./side.ts";

/** The options of the strategy `layers`. */
export interface LayersOptions {
  /** The side where the edges go: the first layer is on the other side. */
  readonly side: Side;
  /** The distance between two layers. The value 0 means 2 times the gap. */
  readonly distance: number;
  /** The place of a layer across the direction of the edges: at the start, at the middle or at the end. */
  readonly align: "center" | "start" | "end";
  /** The field of the data of a child that gives its lane, for example `repo`. An empty text gives no lanes. */
  readonly lanes: string;
  /** The names of the lanes in their order, with a comma between two names. The other lanes come after them, in the order of the children. */
  readonly laneOrder: string;
  /** The height of the header at the top of each lane. */
  readonly laneHeader: number;
}

/** The strategy `layers`. */
export const layers: Strategy<LayersOptions> = defineStrategy<LayersOptions>({
  type: "layers",
  description: "The layers strategy puts the children in layers in the direction of the edges between them, like a flowchart.",
  options: {
    side: { type: "enum", values: ["bottom", "top", "left", "right"], default: "bottom", description: "The side where the edges go: the first layer is on the other side." },
    distance: { type: "number", default: 0, min: 0, description: "The distance between two layers. The value 0 means 2 times the gap." },
    align: { type: "enum", values: ["center", "start", "end"], default: "center", description: "The place of a layer across the direction of the edges: at the start, at the middle or at the end." },
    lanes: { type: "text", default: "", description: "The field of the data of a child that gives its lane. An empty text gives no lanes. One lane gives the layout with no lanes." },
    laneOrder: { type: "text", default: "", description: "The names of the lanes in their order, with a comma between two names. The other lanes come after them, in the order of the children." },
    laneHeader: { type: "number", default: 24, min: 0, description: "The height of the header at the top of each lane." },
  },
  arrange({ mode, self, children, options, gap, edges = [] }) {
    const k = children.length;
    const { names, lane } = lanesOf(children, options);
    // One lane is the layout with no lanes, so it has no header and no space around it.
    const banded = names.length > 1;
    const pad = banded ? gap / 2 : 0;
    const header = banded ? options.laneHeader : 0;
    const { order } = orderLayers(k, layersOf(k, edges), edges, PASSES, lane);
    // The axis of the flow: y for the sides bottom and top, x for the sides left and right.
    const down = options.side === "bottom" || options.side === "top";
    const forward = options.side === "bottom" || options.side === "right";
    const distance = options.distance > 0 ? options.distance : 2 * gap;
    const along = (c: MeasuredChild): { from: number; size: number } => (down ? { from: c.extent.y, size: c.extent.height } : { from: c.extent.x, size: c.extent.width });
    const across = (c: MeasuredChild): { from: number; size: number } => (down ? { from: c.extent.x, size: c.extent.width } : { from: c.extent.y, size: c.extent.height });

    // The depth of each layer. The children of a layer in one lane are a run, and a run has a length across the flow.
    const depths = order.map((layer) => Math.max(...layer.map((c) => along(at(children, c)).size)));
    const runs = order.map((layer) => runsOf(layer, lane));
    const lengthOf = (run: readonly number[]): number => run.reduce((sum, c, i) => sum + across(at(children, c)).size + (i > 0 ? gap : 0), 0);
    // The breadth of a lane is the length of its longest run.
    const breadths = names.map(() => 0);
    for (const run of runs.flat()) breadths[laneOf(run, lane)] = Math.max(at(breadths, laneOf(run, lane)), lengthOf(run));
    // The header is at the top. It is before the layers of a lane of columns, and before the runs of a lane of rows.
    const beforeFlow = pad + (down ? header : 0);
    const beforeRun = pad + (down ? 0 : header);
    const starts: number[] = [];
    let widest = 0;
    for (const breadth of breadths) {
      starts.push(widest);
      widest += beforeRun + breadth + pad;
    }
    const layered = depths.reduce((sum, d, i) => sum + d + (i > 0 ? distance : 0), 0);
    const total = beforeFlow + layered + pad;

    const offsets = children.map(() => ({ x: 0, y: 0 }));
    let flow = 0;
    runs.forEach((layer, l) => {
      const depth = at(depths, l);
      // The first layer is at the start of the flow. On the sides top and left, the flow goes to smaller values.
      const start = beforeFlow + (forward ? flow : layered - flow - depth);
      for (const run of layer) {
        const free = at(breadths, laneOf(run, lane)) - lengthOf(run);
        let cross = at(starts, laneOf(run, lane)) + beforeRun + (options.align === "start" ? 0 : options.align === "end" ? free : free / 2);
        for (const c of run) {
          const child = at(children, c);
          const a = along(child);
          const b = across(child);
          // The extent is centered in the depth of its layer.
          const main = start + (depth - a.size) / 2 - a.from;
          const side = cross - b.from;
          offsets[c] = down ? { x: side, y: main } : { x: main, y: side };
          cross += b.size + gap;
        }
      }
      flow += depth + distance;
    });

    const edgeFlow = DIRECTION[options.side];
    // In the linked mode, the layers go on the side of the node, centered on it.
    const shift = mode === "nested" ? { x: 0, y: 0 } : linkedShift(options.side, self, widest, total, distance);
    const lanes = names.map((name, i): LaneArea => {
      const from = at(starts, i);
      const size = beforeRun + at(breadths, i) + pad;
      return { name, header, ...(down ? { x: shift.x + from, y: shift.y, width: size, height: total } : { x: shift.x, y: shift.y + from, width: total, height: size }) };
    });
    const areas = banded ? { lanes } : {};
    if (mode === "nested") return { offsets, flow: edgeFlow, ...areas };
    return { offsets: offsets.map((o) => ({ x: o.x + shift.x, y: o.y + shift.y })), direction: edgeFlow, flow: edgeFlow, ...areas };
  },
});

/** This function gives the lane of each child as an index of `names`, and the names of the lanes in their order. No lane is empty. */
function lanesOf(children: readonly MeasuredChild[], options: LayersOptions): { names: string[]; lane: number[] } {
  if (options.lanes === "") return { names: [""], lane: children.map(() => 0) };
  const values = children.map((c) => laneName(c.data, options.lanes));
  const used = new Set(values);
  const first = options.laneOrder.split(",").map((name) => name.trim()).filter((name) => name !== "" && used.has(name));
  // The lane of the children with no value has no name, and it is the last lane.
  const names = [...new Set([...first, ...[...used].filter((name) => name !== "")])];
  if (used.has("")) names.push("");
  const index = new Map(names.map((name, i) => [name, i]));
  return { names, lane: values.map((name) => index.get(name) ?? 0) };
}

/** This function gives the value of a field of the data as the name of a lane. A value that is not a text, a number or a boolean gives an empty name. */
function laneName(data: unknown, field: string): string {
  if (typeof data !== "object" || data === null || !Object.hasOwn(data, field)) return "";
  const value: unknown = Reflect.get(data, field);
  return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value).trim() : "";
}

/** This function splits a layer into its runs: the children of one lane that are together. */
function runsOf(layer: readonly number[], lane: readonly number[]): number[][] {
  const runs: number[][] = [];
  let last = -1;
  for (const c of layer) {
    if (at(lane, c) === last) at(runs, runs.length - 1).push(c);
    else runs.push([c]);
    last = at(lane, c);
  }
  return runs;
}

/** This function gives the lane of a run. */
function laneOf(run: readonly number[], lane: readonly number[]): number {
  return at(lane, at(run, 0));
}

/** This function gives the move of the block of layers to the side of the node, in the linked mode. */
function linkedShift(side: Side, self: { readonly width: number; readonly height: number }, widest: number, total: number, distance: number): { x: number; y: number } {
  switch (side) {
    case "bottom":
      return { x: (self.width - widest) / 2, y: self.height + distance };
    case "top":
      return { x: (self.width - widest) / 2, y: -distance - total };
    case "right":
      return { x: self.width + distance, y: (self.height - widest) / 2 };
    case "left":
      return { x: -distance - total, y: (self.height - widest) / 2 };
  }
}

/**
 * This function gives the layer of each child. It turns around the edges that close a cycle: the back edges of a
 * depth-first search. Then it gives each child the length of its longest path from a child with no edge into it.
 */
function layersOf(k: number, edges: readonly ChildEdge[]): number[] {
  const next: number[][] = Array.from({ length: k }, () => []);
  for (const e of edges) if (e.from !== e.to && e.from >= 0 && e.to >= 0 && e.from < k && e.to < k) at(next, e.from).push(e.to);
  // A depth-first search without recursion. A back edge goes to a child on the stack of the search.
  const state = new Uint8Array(k);
  const forward: number[][] = Array.from({ length: k }, () => []);
  for (let root = 0; root < k; root++) {
    if (at(state, root) !== 0) continue;
    const stack: [number, number][] = [[root, 0]];
    state[root] = 1;
    while (stack.length > 0) {
      const top = at(stack, stack.length - 1);
      const [v, i] = top;
      const out = at(next, v);
      if (i >= out.length) {
        state[v] = 2;
        stack.pop();
        continue;
      }
      top[1] = i + 1;
      const w = at(out, i);
      if (at(state, w) === 1) at(forward, w).push(v);
      else at(forward, v).push(w);
      if (at(state, w) === 0) {
        state[w] = 1;
        stack.push([w, 0]);
      }
    }
  }
  // The longest path, in a topological order (Kahn).
  const indegree = new Int32Array(k);
  for (const out of forward) for (const w of out) indegree[w] = at(indegree, w) + 1;
  const queue: number[] = [];
  for (let v = 0; v < k; v++) if (at(indegree, v) === 0) queue.push(v);
  const layer: number[] = Array.from({ length: k }, () => 0);
  for (let head = 0; head < queue.length; head++) {
    const v = at(queue, head);
    for (const w of at(forward, v)) {
      layer[w] = Math.max(at(layer, w), at(layer, v) + 1);
      indegree[w] = at(indegree, w) - 1;
      if (at(indegree, w) === 0) queue.push(w);
    }
  }
  return layer;
}

