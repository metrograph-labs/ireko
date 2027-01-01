/**
 * The gate of the decision on the shapes pass (D10 in `docs/REVIEW.md`): the entry `ireko` keeps the hand code while the
 * shapes module does not fit in the size budget. When the module fits, the first test fails. Then read the decision again.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { afterAll, describe, expect, it } from "vitest";
import { layout } from "../src/index.ts";
import { exampleTrees, fullTrees, randomTrees } from "../src/test/shape-trees.ts";
import { changed, limitOf, shapesSize, SWITCH, writeSource } from "./shapes-size.ts";

const folder = mkdtempSync(resolve(import.meta.dirname, "../.shapes-size-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

// A mutation run (IREKO_FAST=1) puts all mutants of a file in its source, so the size and the bits are not those of the package.
const MUTATION = process.env["IREKO_FAST"] === "1";

describe.skipIf(MUTATION)("the shapes module in the entry ireko", () => {
  it("does not fit in the size budget, so the entry keeps the hand code", async () => {
    const { hand, module, growth, limit, room } = await shapesSize();
    expect(hand).toBeLessThanOrEqual(limit);
    expect(growth).toBe(module - hand);
    // A failure here is good news: the shapes module fits now. Read the decision D10 in docs/REVIEW.md again.
    expect(growth).toBeGreaterThan(room);
  });

  it("gives the bits of the hand code in the source that the script measures", async () => {
    writeSource(folder, SWITCH);
    const other = (await import(join(folder, "index.ts"))) as { readonly layout: typeof layout };
    expect(other.layout).not.toBe(layout);
    const trees = [...exampleTrees(), ...fullTrees(false), ...randomTrees(300)];
    // The names of the trees with a difference. `isDeepStrictEqual` compares numbers with `Object.is`.
    expect(trees.filter(({ input, options }) => !isDeepStrictEqual(other.layout(input, options), layout(input, options))).map(({ name }) => name)).toEqual([]);
  });

  it("stops when a file does not have the text of a change one time", () => {
    const change = { file: "a.ts", from: "one", to: "two" };
    expect(changed("one and more", change)).toBe("two and more");
    expect(() => changed("one one", change)).toThrow(/does not have this text one time/);
    expect(() => changed("none", { ...change, from: ["n", "z"] })).toThrow(/does not have this text one time/);
    expect(() => changed("one", { ...change, from: ["one", "z"] })).toThrow(/does not have the end/);
    expect(changed("a b c", { ...change, from: ["b", "c"], to: "" })).toBe("a c");
    expect(changed("a", { ...change, from: "\0", to: " b" })).toBe("a b");
  });

  it("reads the limit of the entry in bytes", () => {
    expect(limitOf('[{ "name": "ireko: layout", "limit": "20.3 kB" }]')).toBe(20_300);
    expect(() => limitOf("[]")).toThrow(/no limit in kB/);
  });
});
