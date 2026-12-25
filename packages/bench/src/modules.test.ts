import { canonicalHash } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { codeOf } from "./modules-code.ts";
import { LONG_TIMING, MANY_TIMING, MODULE_CASES, moduleCaseOf, roundGroups, SHORT_TIMING } from "./modules.ts";

describe("the cases of the bench of the Vex modules", () => {
  it("have one name each, and an unknown name is an error", () => {
    const names = MODULE_CASES.map((entry) => entry.id);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("shape-200");
    for (const entry of MODULE_CASES) expect(moduleCaseOf(entry.id)).toBe(entry);
    expect(() => moduleCaseOf("tree-13")).toThrow(/There is no case tree-13/);
  });

  it("have a long warm-up when a call is long, because V8 compiles by the count of calls", () => {
    const long = MODULE_CASES.filter((entry) => entry.timing.warmMs >= 3000 && entry.timing.samples >= 75).map((entry) => entry.id);
    expect(long).toEqual(["tree-200", "tree-1000", "shape-200", "layout-111", "layout-1111"]);
    expect(moduleCaseOf("tree-200-shapes").timing).toBe(MANY_TIMING);
    for (const entry of MODULE_CASES) expect([LONG_TIMING, MANY_TIMING, SHORT_TIMING]).toContain(entry.timing);
  });

  it("have more rounds when the time changes from process to process, and each case is in one group", () => {
    const names = MODULE_CASES.map((entry) => entry.id);
    const groups = roundGroups(names, 10);
    expect(groups.map((group) => group.rounds)).toEqual([30, 10]);
    expect(groups[0]?.cases).toEqual(["tree-3-shapes", "tree-12", "tree-12-shapes", "tree-200-shapes", "shape-3", "shape-12"]);
    expect(groups.flatMap((group) => group.cases).toSorted()).toEqual(names.toSorted());
    expect(roundGroups(["layout-111"], 6)).toEqual([{ cases: ["layout-111"], rounds: 6 }]);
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
