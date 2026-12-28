/**
 * The gate of the decision on the shapes pass (D10 in `docs/REVIEW.md`): the entry `ireko` keeps the hand code while the
 * shapes module does not fit in the size budget. When the module fits, the first test fails. Then read the decision again.
 */
import { mkdtempSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { layout } from "../src/index.ts";
import { exampleTrees, fullTrees, randomTrees } from "../src/test/shape-trees.ts";
import { changed, limitOf, shapesSize, SWITCH, writeSource } from "./shapes-size.ts";

const folder = mkdtempSync(resolve(import.meta.dirname, "../.shapes-size-"));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

describe("the shapes module in the entry ireko", () => {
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
    for (const { name, input, options } of [...exampleTrees(), ...fullTrees(false), ...randomTrees(300)]) expect(other.layout(input, options), name).toStrictEqual(layout(input, options));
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
