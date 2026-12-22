import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { defectsOf } from "../../test/invariants.ts";
import { at } from "../at.ts";
import { BUILTIN_STRATEGY_NAMES } from "./names.ts";
import { createEngine, layout } from "../engine.ts";
import { inputArbitrary, optionsArbitrary } from "../../test/arbitrary.ts";
import * as entry from "../../strategies/force.ts";
import type { Rect } from "../geometry.ts";
import { defaultsOf } from "../options.ts";
import type { ChildEdge, MeasuredChild } from "../strategy.ts";
import { force } from "./force.ts";
import type { ForceOptions } from "./force-options.ts";

const leaf = (id: string, width = 100, height = 50): MeasuredChild => ({ id, box: { width, height }, extent: { x: 0, y: 0, width, height }, mode: "linked" });
const arrange = (children: MeasuredChild[], edges: ChildEdge[] = [], mode: "nested" | "linked" = "nested", options: Partial<ForceOptions> = {}) =>
  force.arrange({ id: "p", mode, self: { width: 100, height: 50 }, children, options: { ...defaultsOf(force.options), ...options }, gap: 10, depth: 0, edges });

/** The extent of each child at its offset. */
const extents = (children: readonly MeasuredChild[], offsets: readonly { x: number; y: number }[]): Rect[] =>
  children.map((c, i) => ({ x: (offsets[i]?.x ?? 0) + c.extent.x, y: (offsets[i]?.y ?? 0) + c.extent.y, width: c.extent.width, height: c.extent.height }));
const apart = (a: Rect, b: Rect, margin: number) =>
  a.x + a.width + margin <= b.x + 1e-9 || b.x + b.width + margin <= a.x + 1e-9 || a.y + a.height + margin <= b.y + 1e-9 || b.y + b.height + margin <= a.y + 1e-9;

/** The ratio between a shape and its target, 1 or more. */
const off = (value: number, aim: number) => Math.max(value / aim, aim / value);

type Offsets = { offsets: readonly { x: number; y: number }[] };
/** The distance between the first and the fifth child. */
const distance = (out: Offsets) => Math.hypot((out.offsets[0]?.x ?? 0) - (out.offsets[4]?.x ?? 0), (out.offsets[0]?.y ?? 0) - (out.offsets[4]?.y ?? 0));
/** The offset of each child, by its identifier. */
const byId = (cs: readonly MeasuredChild[], out: Offsets) => new Map(cs.map((c, i) => [c.id, out.offsets[i]]));

const children = fc
  .array(fc.record({ width: fc.integer({ min: 10, max: 200 }), height: fc.integer({ min: 10, max: 120 }), x: fc.integer({ min: -40, max: 0 }), y: fc.integer({ min: -40, max: 0 }) }), { minLength: 1, maxLength: 12 })
  .map((list) => list.map((r, i): MeasuredChild => ({ id: `c${String(i).padStart(2, "0")}`, box: { width: r.width, height: r.height }, extent: { x: r.x, y: r.y, width: r.width - r.x, height: r.height - r.y }, mode: "linked" })));
const withEdges = children.chain((list) => fc.tuple(fc.constant(list), fc.array(fc.record({ from: fc.nat(list.length - 1), to: fc.nat(list.length - 1) }), { maxLength: list.length })));

/** An engine with the opt-in strategy. */
const engine = createEngine({ strategies: [entry.forceStrategy] });

describe("force", () => {
  it("gives no offsets for no children", () => {
    expect(arrange([])).toEqual({ offsets: [], content: { x: 0, y: 0, width: 0, height: 0 } });
    expect(arrange([], [], "linked")).toEqual({ offsets: [], direction: "down" });
  });

  it("puts the extents at (0, 0) and makes the content hold them", () => {
    const list = [leaf("a"), leaf("b", 80, 80), leaf("c", 40, 120)];
    const out = arrange(list);
    const boxes = extents(list, out.offsets);
    expect(Math.min(...boxes.map((r) => r.x))).toBeCloseTo(0, 9);
    expect(Math.min(...boxes.map((r) => r.y))).toBeCloseTo(0, 9);
    for (const r of boxes) {
      expect(r.x + r.width).toBeLessThanOrEqual((out.content?.width ?? 0) + 1e-9);
      expect(r.y + r.height).toBeLessThanOrEqual((out.content?.height ?? 0) + 1e-9);
    }
  });

  it("puts linked children below the node, by the distance", () => {
    const list = [leaf("a"), leaf("b"), leaf("c")];
    const out = arrange(list, [], "linked", { distance: 30 });
    expect(out.direction).toBe("down");
    expect(Math.min(...extents(list, out.offsets).map((r) => r.y))).toBeCloseTo(50 + 30, 9);
  });

  it("pulls two children with an edge nearer than without it", () => {
    const list = [leaf("a"), leaf("b"), leaf("c"), leaf("d"), leaf("e")];
    expect(distance(arrange(list, [{ from: 0, to: 4 }], "nested", { strength: 0.24 }))).toBeLessThan(distance(arrange(list)));
  });

  it("gives the option theta to the relaxation: far children repel as one child", () => {
    // 60 children are a grid of 8 columns at the start, so each child has far groups.
    const list = Array.from({ length: 60 }, (_, i) => leaf(`c${String(i).padStart(2, "0")}`, 60 + ((i * 37) % 90), 30 + ((i * 53) % 60)));
    const edges = list.slice(6).map((_, i) => ({ from: i + 6, to: (i * 5) % 6 }));
    const each = arrange(list, edges), group = arrange(list, edges, "nested", { theta: 1 });
    expect(arrange(list, edges, "nested", { theta: 0 })).toEqual(each);
    expect(group.offsets).not.toEqual(each.offsets);
    const boxes = extents(list, group.offsets);
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(apart(at(boxes, i), at(boxes, j), 10)).toBe(true);
    expect(defaultsOf(force.options).theta).toBe(0);
  });

  it("refuses a theta above 1 with a finding of the engine", () => {
    const out = engine.layout({ root: { id: "r", layout: { type: "force", theta: 1.5 }, mode: "nested", children: ["a", "b"].map((id) => ({ id, size: { width: 80, height: 40 } })) } });
    expect(out.issues.map((i) => i.code)).toContain("INVALID_OPTION");
  });

  it("keeps the margin between each two extents", () => {
    fc.assert(fc.property(withEdges, fc.integer({ min: 0, max: 30 }), fc.constantFrom(0, 0.5, 1), ([list, edges], margin, theta) => {
      const boxes = extents(list, arrange(list, edges, "nested", { margin, theta }).offsets);
      const used = margin > 0 ? margin : 10;
      for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(apart(at(boxes, i), at(boxes, j), used)).toBe(true);
    }), { numRuns: 200 });
  });

  describe("the option aspect", () => {
    // 40 children of different sizes with some springs, as a picture of cards.
    const list = Array.from({ length: 40 }, (_, i) => leaf(`c${String(i).padStart(2, "0")}`, 120 + ((i * 37) % 90), 40 + ((i * 53) % 140)));
    const edges = list.slice(5).map((_, i) => ({ from: i + 5, to: (i * 3) % 5 }));
    const shape = (options: Partial<ForceOptions>): number => {
      const { content } = arrange(list, edges, "nested", options);
      return (content?.width ?? 0) / (content?.height ?? 1);
    };
    it("gives the content approximately the width divided by the height that the caller asks for", () => {
      for (const aspect of [0.6, 1, 1.6, 2.2]) expect(off(shape({ aspect }), aspect)).toBeLessThan(1.25);
      expect(off(shape({}), 2.2)).toBeGreaterThan(1.5);
    });

    it("starts from a grid with the shape of the target", () => {
      // With no force steps, the result is the start grid at the first scale.
      const [tall, wide] = [0.5, 2.5].map((aspect) => shape({ aspect, iterations: 0, rounds: 1 }));
      expect(tall).toBeLessThan(0.75);
      expect(wide).toBeGreaterThan(1.6);
    });

    it("gives the layout with no target for the value 0", () => {
      expect(defaultsOf(force.options).aspect).toBe(0);
      expect(arrange(list, edges, "nested", { aspect: 0, rounds: 5 })).toEqual(arrange(list, edges, "nested", { rounds: 1 }));
    });

    it("gives a shape that is as near or nearer with more rounds", () => {
      for (const aspect of [0.4, 1, 2.5]) {
        const shapes = [1, 2, 3, 5].map((rounds) => off(shape({ aspect, rounds }), aspect));
        for (let i = 1; i < shapes.length; i++) expect(at(shapes, i)).toBeLessThanOrEqual(at(shapes, i - 1));
      }
    });

    it("keeps the margin between each two extents", () => {
      fc.assert(fc.property(withEdges, fc.integer({ min: 0, max: 30 }), fc.double({ min: 0.1, max: 10, noNaN: true }), ([cs, es], margin, aspect) => {
        const boxes = extents(cs, arrange(cs, es, "nested", { margin, aspect }).offsets);
        const used = margin > 0 ? margin : 10;
        for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) expect(apart(at(boxes, i), at(boxes, j), used)).toBe(true);
      }), { numRuns: 200 });
    });

    it("takes extents with no width or no height", () => {
      const out = arrange([leaf("a", 0, 0), leaf("b", 0, 0)], [], "nested", { aspect: 2 });
      expect(out.offsets.flatMap((p) => [p.x, p.y]).every(Number.isFinite)).toBe(true);
    });

    it("refuses 0 rounds and an aspect below 0 with a finding of the engine", () => {
      for (const option of [{ rounds: 0 }, { aspect: -1 }]) {
        const out = engine.layout({ root: { id: "r", layout: { type: "force", ...option }, mode: "nested", children: ["a", "b"].map((id) => ({ id, size: { width: 80, height: 40 } })) } });
        expect(out.issues.map((i) => i.code)).toContain("INVALID_OPTION");
      }
    });
  });

  it("does not depend on the order of the children: the identifiers set the order", () => {
    fc.assert(fc.property(withEdges, fc.nat(), ([list, edges], turn) => {
      const k = turn % list.length;
      const order = [...list.keys()].map((i) => (i + k) % list.length).toReversed();
      const where = new Map(order.map((from, to) => [from, to]));
      const turned = order.map((i) => at(list, i));
      const turnedEdges = edges.map((e) => ({ from: where.get(e.from) ?? 0, to: where.get(e.to) ?? 0 }));
      expect(byId(turned, arrange(turned, turnedEdges))).toEqual(byId(list, arrange(list, edges)));
    }), { numRuns: 100 });
  });

  it("with start order, puts the children in the start grid in their order, from the top left", () => {
    // With no force steps, the result is the start grid. The ids are in the reverse of the order of the children.
    const list = ["e", "d", "c", "b", "a"].map((id) => leaf(id));
    const out = arrange(list, [], "nested", { start: "order", iterations: 0 });
    const cell = { x: 100 + 10, y: 50 + 10 };
    const grid = [0, 1, 2, 3, 4].map((place) => ({ x: (place % 3) * cell.x, y: Math.floor(place / 3) * cell.y }));
    expect(out.offsets).toEqual(grid);
    // With start id, the child "a" (the last child) takes the first cell.
    const byIds = arrange(list, [], "nested", { iterations: 0 });
    expect(byIds.offsets[4]).toEqual({ x: 0, y: 0 });
    expect(byIds.offsets[0]).toEqual(grid[4]);
  });

  it("with start order, makes a start grid that follows the order of the children and not the identifiers", () => {
    // The relaxation itself reads the identifiers, so the property holds for the start grid: no force steps.
    fc.assert(fc.property(withEdges, ([list, edges]) => {
      const renamed = list.map((c, i) => ({ ...c, id: `z${String(list.length - i).padStart(2, "0")}` }));
      const start = { start: "order", iterations: 0 } as const;
      expect(arrange(renamed, edges, "nested", start).offsets).toEqual(arrange(list, edges, "nested", start).offsets);
    }), { numRuns: 50 });
  });

  it("refuses a start that is not id or order with a finding of the engine", () => {
    const out = engine.layout({ root: { id: "r", layout: { type: "force", start: "weight" }, mode: "nested", children: ["a", "b"].map((id) => ({ id, size: { width: 80, height: 40 } })) } });
    expect(out.issues.map((i) => i.code)).toContain("INVALID_OPTION");
  });

  it("gives the same positions after a new name for each child that keeps the order of the identifiers", () => {
    fc.assert(fc.property(withEdges, ([list, edges]) => {
      const renamed = list.map((c) => ({ ...c, id: `node-${c.id}` }));
      expect(arrange(renamed, edges).offsets).toEqual(arrange(list, edges).offsets);
    }), { numRuns: 50 });
  });

  it("refuses a strength above 0.5 with a finding of the engine", () => {
    const out = engine.layout({ root: { id: "r", layout: { type: "force", strength: 0.9 }, mode: "nested", children: ["a", "b"].map((id) => ({ id, size: { width: 80, height: 40 } })) } });
    expect(out.issues.map((i) => i.code)).toContain("INVALID_OPTION");
  });

  it("gives a layout with no defects through the engine", () => {
    const out = engine.layout({
      root: { id: "r", layout: { type: "force", strength: 0.24 }, mode: "nested", children: ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, size: { width: 80, height: 40 } })) },
      edges: [{ source: "a", target: "b" }, { source: "b", target: "c" }, { source: "d", target: "e" }],
    });
    expect(out.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(defectsOf(out)).toEqual([]);
  });

  it("gives no defects through the engine on random trees that also use force", () => {
    fc.assert(fc.property(inputArbitrary({ force: true, maxDepth: 3 }), optionsArbitrary(), (input, options) => {
      const out = engine.layout(input, options);
      expect(out.issues.filter((i) => i.code === "UNKNOWN_LAYOUT")).toEqual([]);
      expect(defectsOf(out)).toEqual([]);
    }), { numRuns: 150 });
  });
});

describe("force is opt-in", () => {
  it("is not a built-in strategy, so layout without a registration does not know it", () => {
    expect(BUILTIN_STRATEGY_NAMES).not.toContain("force");
    expect(createEngine().strategies.has("force")).toBe(false);
    const out = layout({ root: { id: "r", layout: { type: "force" }, mode: "nested", children: [{ id: "a" }, { id: "b" }] } });
    const finding = out.issues.find((i) => i.code === "UNKNOWN_LAYOUT");
    expect(finding?.message).toMatch(/createEngine\(\{ strategies \}\)/);
    expect(finding?.message).toMatch(/ireko\/strategies\/force/);
  });

  it("names createEngine, and not force, for another unknown strategy", () => {
    const out = layout({ root: { id: "r", layout: { type: "spiral" }, children: [{ id: "a" }] } });
    const message = out.issues.find((i) => i.code === "UNKNOWN_LAYOUT")?.message ?? "";
    expect(message).toMatch(/createEngine/);
    expect(message).not.toMatch(/force/);
  });

  it("exports the strategy, its builder and relaxForces from the subpath", () => {
    expect(entry.forceStrategy).toBe(force);
    expect(typeof entry.relaxForces).toBe("function");
    expect(entry.MAX_SPRING_STRENGTH).toBe(0.5);
    expect(entry.MAX_THETA).toBe(1);
    const out = engine.layout({ root: entry.force.nested("r", { strength: 0.24 }, "a", "b", "c") });
    expect(out.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(defectsOf(out)).toEqual([]);
  });
});
