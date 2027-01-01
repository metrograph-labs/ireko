/** The parts of the read of the cuts that need no checkout of Vex. */
import { describe, expect, it } from "vitest";
import { EDITS, replaced, sameShapes, shareHelpers } from "./shape-cuts.ts";

const count = (records: readonly unknown[]): number => records.length;

describe("the cuts of the shapes module", () => {
  it("moves a helper with the same text to one file, and keeps a name with two texts", () => {
    const one = "const E = {};\nfunction F() { throw E; }\nfunction G(x) { return x; }\nexport function one() { return F(); }\n";
    const two = "const E = {};\nfunction F() { throw E; }\nfunction G(x) { return -x; }\nexport function two() { return G(1); }\n";
    const { helpers, modules } = shareHelpers([one, two], "./helpers.js");
    expect(helpers).toBe("export const E = {};\nexport function F() { throw E; }\n");
    expect(modules[0]).toContain(`import { E, F } from "./helpers.js";`);
    expect(modules[0]).not.toContain("function F()");
    expect(modules[1]).toContain("function G(x) { return -x; }");
  });

  it("stops when the print does not have the part of an edit", () => {
    expect(replaced("a b", /b/, "$&c")).toBe("a $&c");
    for (const { edit } of EDITS) expect(() => edit("export function nodeShape() {}")).toThrow("The print does not have this part");
  });

  it("stops when an edited module gives another shape", () => {
    expect(() => { sameShapes(count, count); }).not.toThrow();
    expect(() => { sameShapes(count, (records) => Math.min(records.length, 3)); }).toThrow("gives another shape");
  });
});
