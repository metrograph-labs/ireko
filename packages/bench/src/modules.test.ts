import { canonicalHash } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { codeOf } from "./modules-code.ts";
import { MODULE_CASES, moduleCaseOf } from "./modules.ts";

describe("the cases of the bench of the Vex modules", () => {
  it("have one name each, and an unknown name is an error", () => {
    const names = MODULE_CASES.map((entry) => entry.id);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("shape-200");
    for (const entry of MODULE_CASES) expect(moduleCaseOf(entry.id)).toBe(entry);
    expect(() => moduleCaseOf("tree-13")).toThrow(/There is no case tree-13/);
  });

  it("give the same result in the two arms, and the arms are not the same code", async () => {
    const [hand, vex] = await Promise.all([codeOf("hand"), codeOf("vex")]);
    expect(hand.tree).not.toBe(vex.tree);
    expect(hand.shape).not.toBe(vex.shape);
    expect(hand.layout).not.toBe(vex.layout);
    const hashes = (code: typeof hand): string[] => MODULE_CASES.map((entry) => `${entry.id} ${canonicalHash(entry.run(code)())}`);
    expect(hashes(vex)).toEqual(hashes(hand));
  });

  it("give the same result at each call, so one hash stands for the timed calls", async () => {
    const hand = await codeOf("hand");
    for (const id of ["tree-3-shapes", "shape-12", "layout-111"]) {
      const call = moduleCaseOf(id).run(hand);
      expect(canonicalHash(call())).toBe(canonicalHash(call()));
    }
  });
});
