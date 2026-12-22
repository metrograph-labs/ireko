import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createEngine, layout } from "../engine.ts";
import type { Rect } from "../geometry.ts";
import type { EdgeSpec, Layout, LayoutWithOptions, NodeSpec, PlacedLane, PlacedNode } from "../model.ts";
import { defaultsOf } from "../options.ts";
import type { AnyStrategy, ChildEdge, MeasuredChild } from "../strategy.ts";
import { defectsOf } from "../../test/invariants.ts";
import { layers, type LayersOptions } from "./layers.ts";

const runs = (n: number): { numRuns: number } => ({ numRuns: process.env["IREKO_FAST"] === "1" ? Math.ceil(n / 10) : n });

const leaf = (id: string, data?: unknown): MeasuredChild => ({
  id,
  box: { width: 100, height: 50 },
  extent: { x: 0, y: 0, width: 100, height: 50 },
  mode: "linked",
  ...(data === undefined ? {} : { data }),
});
const arrange = (options: Partial<LayersOptions>, children: MeasuredChild[], edges: ChildEdge[], mode: "nested" | "linked" = "nested") =>
  layers.arrange({ id: "p", mode, self: { width: 100, height: 50 }, children, options: { ...defaultsOf(layers.options), ...options }, gap: 10, depth: 0, edges });

const boxOf = (r: Rect): Rect => ({ x: r.x, y: r.y, width: r.width, height: r.height });
const inside = (n: Rect, r: Rect): boolean => n.x >= r.x - 0.01 && n.y >= r.y - 0.01 && n.x + n.width <= r.x + r.width + 0.01 && n.y + n.height <= r.y + r.height + 0.01;
const nodeOf = (out: Layout, id: string): PlacedNode => {
  const n = out.nodes.find((x) => x.id === id);
  if (n === undefined) throw new Error(`no node ${id}`);
  return n;
};
/** The lane of a node, by the value of its field `repo`. */
const laneFor = (out: Layout, id: string): PlacedLane | undefined => {
  const data = nodeOf(out, id).data as { repo?: string } | undefined;
  return out.lanes?.find((l) => l.name === (data?.repo ?? ""));
};

/** The case of the gap: 214 items in 9 lanes, with 164 edges in a lane and 86 between two lanes. The ids say nothing of a project. */
function laneMap(): { children: NodeSpec[]; edges: EdgeSpec[]; between: EdgeSpec[] } {
  let state = 7;
  const draw = (n: number): number => {
    state = (Math.imul(state, 1_103_515_245) + 12_345) >>> 0;
    return (state >>> 8) % n;
  };
  const repos = Array.from({ length: 214 }, (_, i) => (i < 9 ? i : draw(9)));
  const children = repos.map((r, i): NodeSpec => ({ id: `n${String(i)}`, data: { repo: `r${String(r)}` } }));
  const seen = new Set<string>();
  const within: EdgeSpec[] = [];
  const between: EdgeSpec[] = [];
  while (within.length < 164 || between.length < 86) {
    const a = draw(214);
    const b = draw(214);
    const key = `${String(a)}-${String(b)}`;
    // Each edge goes to an item with a larger number, so the map has no cycle.
    if (a >= b || seen.has(key)) continue;
    const list = repos[a] === repos[b] ? within : between;
    if (list.length >= (list === within ? 164 : 86)) continue;
    seen.add(key);
    list.push({ source: `n${String(a)}`, target: `n${String(b)}` });
  }
  return { children, edges: [...within, ...between], between };
}

/** The number of edges with a target that does not start after the end of its source, in the flow to the right. */
const back = (out: Layout, edges: readonly EdgeSpec[]): number => edges.filter((e) => nodeOf(out, e.target).x < nodeOf(out, e.source).x + nodeOf(out, e.source).width).length;

describe("the lanes of the strategy layers", () => {
  it("no edge between two lanes goes back on a map of 214 items in 9 lanes", () => {
    const { children, edges, between } = laneMap();
    expect([children.length, edges.length, between.length]).toEqual([214, 250, 86]);
    const out = layout({ root: { id: "map", mode: "nested", layout: { type: "layers", side: "right", lanes: "repo" }, children }, edges });
    expect(out.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(out.lanes).toHaveLength(9);
    expect(back(out, edges)).toBe(0);
    expect(defectsOf(out)).toEqual([]);

    // A container with its own layers for each lane gives each lane its own layer numbers, so edges go back.
    const rows = [...new Set(children.map((c) => (c.data as { repo: string }).repo))].map((r): NodeSpec => ({ id: r, mode: "nested", layout: { type: "layers", side: "right" }, children: children.filter((c) => (c.data as { repo: string }).repo === r) }));
    const split = layout({ root: { id: "map", mode: "nested", layout: { type: "grid", columns: 1 }, children: rows }, edges });
    expect(back(split, between)).toBeGreaterThan(0);
  });

  it("puts the lanes in rows with a header for the flow to the right", () => {
    const children = [leaf("a", { repo: "x" }), leaf("b", { repo: "y" }), leaf("c", { repo: "x" })];
    const out = arrange({ side: "right", lanes: "repo", laneHeader: 20 }, children, [{ from: 0, to: 1 }, { from: 1, to: 2 }]);
    // Each lane has half a gap on each side: 5 + the header 20 + the box 50 + 5.
    expect(out.lanes).toEqual([
      { name: "x", header: 20, x: 0, y: 0, width: 350, height: 80 },
      { name: "y", header: 20, x: 0, y: 80, width: 350, height: 80 },
    ]);
    expect(out.offsets).toEqual([{ x: 5, y: 25 }, { x: 125, y: 105 }, { x: 245, y: 25 }]);
  });

  it("puts the lanes in columns with a header at the top for the flow down and for the flow up", () => {
    const children = [leaf("a", { repo: "x" }), leaf("b", { repo: "y" })];
    const edges = [{ from: 0, to: 1 }];
    const down = arrange({ lanes: "repo", laneHeader: 20 }, children, edges);
    expect(down.lanes).toEqual([
      { name: "x", header: 20, x: 0, y: 0, width: 110, height: 150 },
      { name: "y", header: 20, x: 110, y: 0, width: 110, height: 150 },
    ]);
    expect(down.offsets).toEqual([{ x: 5, y: 25 }, { x: 115, y: 95 }]);
    expect(arrange({ side: "top", lanes: "repo", laneHeader: 20 }, children, edges).offsets).toEqual([{ x: 5, y: 95 }, { x: 115, y: 25 }]);
  });

  it("aligns the runs of a layer in their own lane", () => {
    const children = [leaf("a", { repo: "x" }), leaf("b", { repo: "x" }), leaf("c", { repo: "x" }), leaf("d", { repo: "y" })];
    const edges = [{ from: 0, to: 1 }, { from: 0, to: 2 }];
    const place = (align: LayersOptions["align"]): number | undefined => arrange({ lanes: "repo", align }, children, edges).offsets[0]?.x;
    expect([place("start"), place("center"), place("end")]).toEqual([5, 60, 115]);
  });

  it("takes the order of the lanes from laneOrder, then from the children, and puts the children with no value last", () => {
    const children = [leaf("a"), leaf("b", { repo: "x" }), leaf("c", { repo: 2 }), leaf("d", { repo: true }), leaf("e", { repo: { no: "name" } }), leaf("f", "text")];
    const names = (laneOrder: string): (string | undefined)[] | undefined => arrange({ lanes: "repo", laneOrder }, children, []).lanes?.map((l) => l.name);
    expect(names("")).toEqual(["x", "2", "true", ""]);
    // A name with no child gives no lane, and a name that is two times in the order counts one time.
    expect(names(" true , unknown, x, true")).toEqual(["true", "x", "2", ""]);
  });

  it("keeps the nodes of a lane together in each layer", () => {
    const children = ["x", "y", "x", "y", "x"].map((repo, i) => leaf(String(i), { repo }));
    const xs = arrange({ lanes: "repo" }, children, []).offsets.map((o) => o.x);
    expect(Math.max(xs[0] ?? 0, xs[2] ?? 0, xs[4] ?? 0)).toBeLessThan(Math.min(xs[1] ?? 0, xs[3] ?? 0));
  });

  it("in the linked mode, a sibling of the node stays outside its lanes, and the bounds hold them", () => {
    for (const type of ["grid", "tree", "radial"]) {
      const out = layout({
        root: {
          id: "r",
          layout: type,
          children: [
            { id: "p", layout: { type: "layers", lanes: "repo" }, children: [{ id: "a", data: { repo: "x" } }, { id: "b", data: { repo: "y" } }] },
            { id: "q", children: [{ id: "q1" }, { id: "q2" }, { id: "q3" }] },
          ],
        },
      });
      expect(out.lanes?.map((l) => l.node)).toEqual(["p", "p"]);
      expect(defectsOf(out)).toEqual([]);
      for (const l of out.lanes ?? []) expect(inside(l, out.bounds)).toBe(true);
    }
  });

  it("scales the lanes and their headers with their container", () => {
    const spec: NodeSpec = { id: "r", mode: "nested", layout: { type: "layers", lanes: "repo" }, children: [{ id: "a", data: { repo: "x" } }, { id: "b", data: { repo: "y" } }] };
    const full = layout({ root: spec });
    const small = layout({ root: { ...spec, fit: "scale", size: { width: 150, height: 90 } } });
    const s = nodeOf(small, "a").scale;
    expect(s).toBeLessThan(1);
    small.lanes?.forEach((l, i) => {
      expect(l.scale).toBe(s);
      expect(l.header).toBeCloseTo((full.lanes?.[i]?.header ?? 0) * s, 6);
      expect(l.width).toBeCloseTo((full.lanes?.[i]?.width ?? 0) * s, 6);
      expect(inside(l, nodeOf(small, "r"))).toBe(true);
    });
  });

  it("a lane that is not finite gives a finding, and the engine uses the grid", () => {
    const bad: AnyStrategy = { type: "bad", description: "A bad strategy.", options: {}, arrange: () => ({ offsets: [{ x: 0, y: 0 }], lanes: [{ name: "x", header: 0, x: Number.NaN, y: 0, width: 1, height: 1 }] }) };
    const out = createEngine({ strategies: [bad] }).layout({ root: { id: "r", layout: "bad", children: [{ id: "a" }] } });
    expect(out.issues.map((i) => i.code)).toEqual(["STRATEGY_FAILED"]);
    expect(out.lanes).toBeUndefined();
  });

  it("a value of lanes that is not a text gives a warning, and the layout has no lanes", () => {
    const out = layout({ root: { id: "r", mode: "nested", layout: { type: "layers", lanes: 3 }, children: [{ id: "a", data: { 3: "x" } }, { id: "b" }] } });
    expect(out.issues.map((i) => i.code)).toEqual(["INVALID_OPTION"]);
    expect(out.lanes).toBeUndefined();
  });
});

/** A random map: children with a lane or no lane, and edges between them. */
const map = fc.integer({ min: 1, max: 16 }).chain((k) =>
  fc.record({
    repos: fc.array(fc.constantFrom("x", "y", "z", undefined), { minLength: k, maxLength: k }),
    pairs: fc.array(fc.tuple(fc.nat(k - 1), fc.nat(k - 1)), { maxLength: 3 * k }),
    side: fc.constantFrom("bottom", "top", "left", "right"),
    align: fc.constantFrom("center", "start", "end"),
    mode: fc.constantFrom("nested" as const, "linked" as const),
    spacing: fc.integer({ min: 0, max: 40 }),
  }),
);
type Map = typeof map extends fc.Arbitrary<infer T> ? T : never;
const lay = (m: Map, options: Partial<LayoutWithOptions>, repoOf: (i: number) => string | undefined): Layout =>
  layout(
    {
      root: {
        id: "r",
        mode: m.mode,
        layout: { type: "layers", side: m.side, align: m.align, ...options },
        children: m.repos.map((_, i) => {
          const repo = repoOf(i);
          return repo === undefined ? { id: `n${String(i)}` } : { id: `n${String(i)}`, data: { repo } };
        }),
      },
      edges: m.pairs.filter(([a, b]) => a !== b).map(([a, b]) => ({ source: `n${String(a)}`, target: `n${String(b)}` })),
    },
    { spacing: m.spacing },
  );

describe("properties of the lanes", () => {
  it("one lane gives the layout with no lanes", () => {
    fc.assert(
      fc.property(map, (m) => {
        expect(lay(m, { lanes: "repo" }, () => "x")).toEqual(lay(m, {}, () => "x"));
      }),
      runs(200),
    );
  });

  it("each child is in its lane below the header, no two lanes overlap, and the layers are the layers with no lanes", () => {
    fc.assert(
      fc.property(map, (m) => {
        const out = lay(m, { lanes: "repo" }, (i) => m.repos[i]);
        const plain = lay(m, {}, (i) => m.repos[i]);
        expect(defectsOf(out)).toEqual([]);
        const lanes = out.lanes ?? [];
        expect(lanes.length).toBe(new Set(m.repos).size > 1 ? new Set(m.repos).size : 0);
        if (lanes.length === 0) return;
        m.repos.forEach((_, i) => {
          const lane = laneFor(out, `n${String(i)}`);
          if (lane === undefined) throw new Error("no lane");
          const body = { ...boxOf(lane), y: lane.y + lane.header, height: lane.height - lane.header };
          expect(inside(nodeOf(out, `n${String(i)}`), body)).toBe(true);
        });
        lanes.forEach((a, i) => {
          for (const b of lanes.slice(i + 1)) expect(a.x + a.width <= b.x + 0.01 || a.y + a.height <= b.y + 0.01).toBe(true);
        });
        // The distance along the flow between two children does not change, so each edge keeps its direction.
        const along = (o: Layout, i: number): number => (m.side === "bottom" || m.side === "top" ? nodeOf(o, `n${String(i)}`).y - nodeOf(o, "n0").y : nodeOf(o, `n${String(i)}`).x - nodeOf(o, "n0").x);
        m.repos.forEach((_, i) => expect(along(out, i)).toBeCloseTo(along(plain, i), 6));
      }),
      runs(300),
    );
  });
});
