import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { exampleTrees, fullTrees, randomTrees } from "../../test/shape-trees.ts";
import { layout as shapesLayout } from "../../shapes/index.ts";
import { at } from "../at.ts";
import { createEngine, layout } from "../engine.ts";
import type { Size } from "../geometry.ts";
import type { Band, Shape } from "../strategy.ts";
import { nodeShape } from "./shape.generated.js";
import { boxShape, handLinkedShape, type LinkedShape, MAX_BANDS, type ShapePart } from "./shape.ts";
import { shapeRecords, vexLinkedShape } from "./shape-vex.ts";

const TREES = [...exampleTrees(), ...fullTrees(false), ...randomTrees(200)];

/** The first difference of two lists of bands, with `Object.is` on each number, or undefined. */
function bandDifference(a: readonly Band[], b: readonly Band[], where: string): string | undefined {
  if (a.length !== b.length) return `${where}: ${String(a.length)} bands against ${String(b.length)}`;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    const y = b[i];
    if (x === undefined || y === undefined) return `${where}: no band ${String(i)}`;
    for (const key of ["from", "to", "min", "max"] as const) {
      if (!Object.is(x[key], y[key])) return `${where}: band ${String(i)} ${key} ${String(x[key])} against ${String(y[key])}`;
    }
  }
  return undefined;
}

function shapeDifference(hand: Shape, vex: Shape): string | undefined {
  return bandDifference(hand.rows, vex.rows, "rows") ?? bandDifference(hand.columns, vex.columns, "columns");
}

describe("the shapes module of Vex against the shapes code of ireko", () => {
  it("gives the same bits for each linked node of each tree", () => {
    let nodes = 0;
    const differences: string[] = [];
    for (const tree of TREES) {
      const compare: LinkedShape = (own, parts) => {
        const hand = handLinkedShape(own, parts);
        const vex = vexLinkedShape(own, parts);
        nodes++;
        const d = shapeDifference(hand, vex);
        if (d !== undefined) differences.push(`${tree.name}: ${d}`);
        return hand;
      };
      createEngine({ linkedShape: compare }).layout(tree.input, tree.options);
    }
    expect(differences).toStrictEqual([]);
    // The examples, the full trees and the random trees have many linked nodes with children.
    expect(nodes).toBeGreaterThan(1000);
  });

  it("gives the layout of the entry `ireko` from the entry `ireko/shapes`", () => {
    for (const tree of TREES) expect(shapesLayout(tree.input, tree.options)).toStrictEqual(layout(tree.input, tree.options));
  });

  it("gives the box to a node without children", () => {
    expect(vexLinkedShape({ width: 10, height: 4 }, [])).toStrictEqual(boxShape({ width: 10, height: 4 }));
  });

  it("gives the same bits where a moved band is not finite: the module and the code of ireko keep Infinity", () => {
    // A sum of two numbers near the largest number overflows. The layout of ireko throws before this point.
    const huge: ShapePart = { shape: boxShape({ width: 1e308, height: 1e308 }), x: 1e308, y: 1e308 };
    const own = { width: 10, height: 4 };
    const hand = handLinkedShape(own, [huge]);
    expect(hand.rows.some((b) => b.max === Infinity)).toBe(true);
    expect(shapeDifference(hand, vexLinkedShape(own, [huge]))).toBeUndefined();
    // A box that is not finite keeps its infinite end in both.
    const wide = { width: Infinity, height: 4 };
    const parts: ShapePart[] = [{ shape: boxShape(own), x: 0, y: 0 }];
    expect(shapeDifference(handLinkedShape(wide, parts), vexLinkedShape(wide, parts))).toBeUndefined();
    // A box with NaN is an error of the module.
    expect(() => vexLinkedShape({ width: Number.NaN, height: 4 }, parts)).toThrow(RangeError);
  });

  it("uses the code of the option `linkedShape`, and `extend` keeps it", () => {
    let calls = 0;
    const counted: LinkedShape = (own, parts) => {
      calls++;
      return handLinkedShape(own, parts);
    };
    const input = { root: { id: "r", layout: "tree", children: [{ id: "a", children: [{ id: "b" }] }, { id: "c" }] } };
    createEngine({ linkedShape: counted }).layout(input);
    const first = calls;
    expect(first).toBeGreaterThan(0);
    createEngine({ linkedShape: counted }).extend({}).layout(input);
    expect(calls).toBe(2 * first);
    let replaced = 0;
    const other: LinkedShape = (own, parts) => {
      replaced++;
      return handLinkedShape(own, parts);
    };
    createEngine({ linkedShape: counted }).extend({ linkedShape: other }).layout(input);
    expect(calls).toBe(2 * first);
    expect(replaced).toBe(first);
  });
});

/** This function gives the shape from the module with one record for each child, so no bands are joined before the module. */
function plainShape(own: Size, parts: readonly ShapePart[]): Shape | "error" {
  const records = parts.map((p) => ({ ox: p.x, oy: p.y, rows: p.shape.rows, cols: p.shape.columns }));
  const value = at(nodeShape(records, { w: own.width, h: own.height, limit: MAX_BANDS }), 0);
  return "vexError" in value ? "error" : { rows: value[0], columns: value[1] };
}

/** This function gives the shape from the adapter, or "error" where the adapter throws. */
function adapterShape(own: Size, parts: readonly ShapePart[]): Shape | "error" {
  try {
    return vexLinkedShape(own, parts);
  } catch {
    return "error";
  }
}

/** The first difference of the adapter from another shape, with `Object.is` on each number. */
function differenceFrom(other: Shape | "error", adapter: Shape | "error"): string | undefined {
  if (other === "error" || adapter === "error") return other === adapter ? undefined : "one of the two is an error";
  return shapeDifference(other, adapter);
}

const lengthOf = (lists: readonly (readonly Band[])[]): number => lists.reduce((sum, list) => sum + list.length, 0);

/** This function counts the bands that the module gets for the children `parts`. */
function bandCount(parts: readonly ShapePart[]): { rows: number; columns: number } {
  const records = shapeRecords(parts);
  return { rows: lengthOf(records.map((r) => r.rows)), columns: lengthOf(records.map((r) => r.cols)) };
}

/** The shape of child `i` of a row: each child has the same levels, and another width and height. */
const childShape = (i: number): Shape => ({
  rows: Array.from({ length: 6 }, (_, k): Band => ({ from: k * 30, to: k * 30 + 20, min: -k * (i % 3), max: 40 + k * (i % 4) })),
  columns: Array.from({ length: 6 }, (_, k): Band => ({ from: k * 20, to: k * 20 + 20, min: 0, max: 20 + k + (i % 5) })),
});

const band = (from: number, to: number, min = 0, max = 9): Band => ({ from, to, min, max });
/** A child with the rows `rows` and no columns. */
const part = (rows: Band[], y = 0): ShapePart => ({ shape: { rows, columns: [] }, x: 0, y });
const rowsOf = (...parts: ShapePart[]): number => bandCount(parts).rows;

describe("the join of the children with the same levels, before the module", () => {
  // Few values, so many children have the same levels, many bands touch and many ends are equal. The two zeros differ in their bits.
  const small = fc.constantFrom(-0, 0, 1, 2, 3, 5);
  const odd = fc.constantFrom(-Infinity, Infinity, Number.NaN, 1e308, -1e308);
  const value = fc.oneof({ weight: 30, arbitrary: small }, { weight: 1, arbitrary: odd });
  // The bands of a level list do not overlap. A free list has bands in any order, also with no size and with overlaps.
  const levels = fc.array(fc.record({ gap: fc.constantFrom(0, 0, 1), size: fc.constantFrom(1, 2), min: small, max: small }), { maxLength: 4 }).map((list) => {
    let end = 0;
    return list.map(({ gap, size, min, max }): Band => {
      const from = end + gap;
      end = from + size;
      return { from, to: end, min, max: min + max };
    });
  });
  const free = fc.array(fc.record({ from: value, to: value, min: value, max: value }), { maxLength: 4 });
  const childrenOf = (bands: fc.Arbitrary<Band[]>, offset: fc.Arbitrary<number>): fc.Arbitrary<ShapePart[]> => {
    const child = fc.record({ shape: fc.record({ rows: bands, columns: bands }), x: offset, y: offset });
    // A copy of a child with other offsets has the same levels on an axis when its offset on that axis is the same.
    const twins = fc.tuple(child, fc.array(fc.record({ x: offset, y: offset, wide: small }), { maxLength: 4 })).map(([first, moves]) => [
      first,
      ...moves.map(({ x, y, wide }): ShapePart => ({ x, y, shape: { rows: first.shape.rows.map((b) => ({ ...b, max: b.max + wide })), columns: first.shape.columns } })),
    ]);
    return fc.array(twins, { minLength: 1, maxLength: 4 }).map((groups) => groups.flat());
  };
  const box = fc.record({ width: small, height: small });

  it("gives the bits of the module and of the code of ireko, for lists of bands that do not overlap", () => {
    let joined = 0;
    fc.assert(
      fc.property(box, childrenOf(levels, small), (own, parts) => {
        const adapter = adapterShape(own, parts);
        const { rows, columns } = bandCount(parts);
        if (rows + columns < parts.reduce((sum, p) => sum + p.shape.rows.length + p.shape.columns.length, 0)) joined++;
        expect(differenceFrom(plainShape(own, parts), adapter)).toBeUndefined();
        expect(differenceFrom(handLinkedShape(own, parts), adapter)).toBeUndefined();
      }),
      { numRuns: 3000, seed: 20_261_223 },
    );
    // The property has a value only when many of its inputs have children that join.
    expect(joined).toBeGreaterThan(1000);
  });

  it("gives the bits of the module for any bands: no size, overlaps, infinite ends and NaN", () => {
    fc.assert(
      fc.property(box, childrenOf(free, value), (own, parts) => {
        expect(differenceFrom(plainShape(own, parts), adapterShape(own, parts))).toBeUndefined();
      }),
      { numRuns: 3000, seed: 20_261_223 },
    );
  });

  it("gives the module one list of rows for 200 children side by side, and does not change the input", () => {
    const parts = Array.from({ length: 200 }, (_, i): ShapePart => ({ shape: childShape(i), x: i * 90, y: 60 }));
    const before = structuredClone(parts);
    expect(bandCount(parts)).toStrictEqual({ rows: 6, columns: 1200 });
    // The same children below each other share their columns.
    const below = parts.map((p) => ({ ...p, x: p.y, y: p.x }));
    expect(bandCount(below)).toStrictEqual({ rows: 1200, columns: 6 });
    const own = { width: 100, height: 40 };
    for (const list of [parts, below]) {
      const adapter = vexLinkedShape(own, list);
      expect(differenceFrom(plainShape(own, list), adapter)).toBeUndefined();
      expect(shapeDifference(handLinkedShape(own, list), adapter)).toBeUndefined();
    }
    expect(parts).toStrictEqual(before);
  });

  it("gives one record for each child when no children join", () => {
    const parts = [1, 2, 3].map((i): ShapePart => ({ shape: boxShape({ width: 10 * i, height: 4 * i }), x: i, y: -i }));
    expect(shapeRecords(parts)).toStrictEqual(parts.map((p) => ({ ox: p.x, oy: p.y, rows: p.shape.rows, cols: p.shape.columns })));
  });

  it("does not join children with other levels, with bands of no size or with overlaps", () => {
    expect(rowsOf(part([band(0, 5)]), part([band(0, 5)]))).toBe(1);
    expect(rowsOf(part([band(0, 5)]), part([band(0, 6)]))).toBe(2);
    expect(rowsOf(part([band(0, 5)]), part([band(1, 5)]))).toBe(2);
    expect(rowsOf(part([band(0, 5)]), part([band(0, 5)], 1))).toBe(2);
    expect(rowsOf(part([band(0, 5)]), part([band(0, 5), band(5, 6)]))).toBe(3);
    expect(rowsOf(part([band(5, 5)]), part([band(5, 5)]))).toBe(2);
    expect(rowsOf(part([band(0, 5, 9, 0)]), part([band(0, 5)]))).toBe(2);
    expect(rowsOf(part([band(0, 5)]), part([band(0, 5, 9, 0)]))).toBe(2);
    expect(rowsOf(part([band(0, 5), band(4, 6)]), part([band(0, 5), band(4, 6)]))).toBe(4);
  });
});
