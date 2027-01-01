import { canonicalHash } from "@mark1russell7/rigor-generators";
import { describe, expect, it } from "vitest";
import { codeOf, passCode } from "./modules-code.ts";
import { LONG_TIMING, MODULE_CASES, moduleCaseOf } from "./modules.ts";

describe("the cases of the bench of the Vex modules", () => {
  it("have one name each, and an unknown name is an error", () => {
    const names = MODULE_CASES.map((entry) => entry.id);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("shape-200");
    for (const entry of MODULE_CASES) expect(moduleCaseOf(entry.id)).toBe(entry);
    expect(() => moduleCaseOf("tree-13")).toThrow(/There is no case tree-13/);
  });

  it("have a long warm-up when a process changes its time after a short one, because V8 compiles by the count of calls", () => {
    expect(LONG_TIMING.warmMs).toBeGreaterThanOrEqual(3000);
    expect(LONG_TIMING.samples).toBeGreaterThanOrEqual(75);
    expect(MODULE_CASES.filter((entry) => entry.timing === LONG_TIMING).map((entry) => entry.id)).toEqual(["layout-1111", "pass-1111", "pass-mixed"]);
  });

  it("give the same result in the two arms, and the arms are not the same code", async () => {
    const [hand, vex] = await Promise.all([codeOf("hand"), codeOf("vex")]);
    expect(hand.tree).not.toBe(vex.tree);
    expect(hand.shape).not.toBe(vex.shape);
    expect(hand.layout).not.toBe(vex.layout);
    const hashes = (code: typeof hand): string[] => MODULE_CASES.map((entry) => `${entry.id} ${canonicalHash(entry.run(code)())}`);
    expect(hashes(vex)).toEqual(hashes(hand));
  });

  it("have the shapes pass alone: the arms share the other passes, and the result is the result of the full entry", async () => {
    const pass = MODULE_CASES.filter((entry) => entry.id.startsWith("pass-"));
    expect(pass.map((entry) => entry.id)).toEqual(["pass-111", "pass-1111", "pass-11111", "pass-mixed"]);
    // A full layout has a longer warm-up than the small cases: V8 compiles its code again after the short one.
    for (const entry of pass) expect(entry.timing?.warmMs).toBeGreaterThanOrEqual(2000);
    const vex = await codeOf("vex");
    const hash = (id: string): string => canonicalHash(moduleCaseOf(id).run(vex)());
    expect(hash("pass-1111")).toBe(hash("layout-1111"));
    expect(hash("pass-mixed")).not.toBe(hash("pass-1111"));
  });

  it("time the shapes pass of the arm, not one code in the two arms", async () => {
    let calls = 0;
    const { shape } = await codeOf("vex");
    const spy: typeof shape = (own, parts) => {
      calls += 1;
      return shape(own, parts);
    };
    const { passLayout } = passCode(spy);
    moduleCaseOf("pass-111").run({ ...(await codeOf("vex")), passLayout })();
    // The strategy of the root reads the shapes of its 10 children. A box with no children needs no pass.
    expect(calls).toBe(10);
  });

  it("give the same result at each call, so one hash stands for the timed calls", async () => {
    const hand = await codeOf("hand");
    for (const id of ["tree-3-shapes", "shape-12", "layout-111"]) {
      const call = moduleCaseOf(id).run(hand);
      expect(canonicalHash(call())).toBe(canonicalHash(call()));
    }
  });
});
