import { firstArm, type PairedTime } from "@mark1russell7/rigor-bench";
import { describe, expect, it } from "vitest";
import { classGate, classRecords } from "./classes.ts";
import { JOBS, LIMITS, limitsOf, MINIMUM_JOBS, START } from "./limits.ts";
import { markdown, report } from "./report.ts";
import { CASES, type CaseSpec } from "./scene.ts";

const ROUNDS = 7;

/** The records of one pair over each case. The ratio b / a of a case is near `ratioOf`, with a small change of `noise` and no random value. */
function pair(ratioOf: (spec: CaseSpec) => number, noise = 0.004): PairedTime[] {
  return CASES.flatMap((spec, at) =>
    Array.from({ length: ROUNDS }, (_, round): PairedTime => {
      const a = spec.boxes * (1 + noise * (((at * 3 + round * 5) % 7) - 3));
      return { case: spec.id, round, first: firstArm(round, at), a, b: a * ratioOf(spec) * (1 + noise * (((at * 5 + round * 3) % 7) - 3)) };
    }),
  );
}

const outcomes = (head: PairedTime[], aa: PairedTime[]): string[] => classGate(head, aa, START).reads.map((read) => `${read.class}: ${read.verdict.outcome}`);

describe("classRecords", () => {
  it("gives one record for each full round, with the same weight for each case", () => {
    const records = classRecords(pair((spec) => (spec.boxes === 50 ? 4 : 1), 0), "small");
    expect(records).toHaveLength(ROUNDS);
    // The ratios are 4 and 1, so the ratio of the class is 2, and not a mean that follows the longer case.
    for (const record of records) expect(record.b / record.a).toBeCloseTo(2, 9);
  });

  it("does not use a round with a missing case", () => {
    const records = pair(() => 1).filter((record) => !(record.case === "picture-100" && record.round === 3));
    expect(classRecords(records, "small")).toHaveLength(ROUNDS - 1);
    expect(classRecords([], "large")).toEqual([]);
  });
});

describe("classGate", () => {
  const aa = pair(() => 1);

  it("passes small pictures that are a bit slower and large pictures that are faster", () => {
    const head = pair((spec) => (spec.class === "small" ? 1.2 : 0.8));
    expect(outcomes(head, aa)).toEqual(["small: within", "large: within"]);
    expect(classGate(head, aa, START).gate.outcome).toBe("pass");
  });

  it("blocks when the large pictures lose their gain, also when the small pictures are fast", () => {
    const { gate } = classGate(pair((spec) => (spec.class === "small" ? 0.5 : 1.2)), aa, START);
    expect(gate.outcome).toBe("block");
    expect(gate.blocks).toEqual(["large"]);
  });

  it("does not pass a job with more noise than the cap", () => {
    const loud = pair(() => 1, 0.2);
    const { gate } = classGate(pair(() => 0.5), loud, START);
    expect(gate.outcome).toBe("no read");
    expect(gate.noRead).toContain("large");
  });

  it("gives no read with no records, and the watched case has no effect", () => {
    expect(classGate([], [], START).gate.outcome).toBe("no read");
    expect(classGate([], [], START).reads.map((read) => read.job)).toEqual([undefined, undefined]);
    expect(classGate(pair((spec) => (spec.class === "watch" ? 9 : 0.8)), aa, START).gate.outcome).toBe("pass");
  });

  it("gives the values of the job for a later limit", () => {
    const [small] = classGate(pair(() => 1.1), aa, START).reads;
    expect(small?.job?.bound).toBeGreaterThan(1.1);
    expect(small?.job?.spread).toBeGreaterThan(0);
  });
});

describe("limitsOf", () => {
  it("gives the worst value of 5 jobs plus their spread, and the start limits with fewer jobs", () => {
    const jobs = [0.8, 0.82, 0.81, 0.84, 0.8].map((bound) => ({ bound, spread: bound / 10 }));
    // The worst bound is 0.84 and the spread is 0.04. The worst noise is 0.084 and its distance from the median is 0.003.
    expect(limitsOf(jobs, START.large)).toEqual({ limit: 0.88, noiseCap: 0.087 });
    expect(limitsOf(jobs.slice(1), START.large)).toBe(START.large);
  });

  it("holds the gain of the large pictures: the limit is 1 or less", () => {
    expect(LIMITS.large.limit).toBeLessThanOrEqual(1);
    for (const id of ["small", "large"] as const) expect(LIMITS[id]).toEqual(limitsOf(JOBS[id], START[id]));
  });
});

describe("the report of the classes", () => {
  it("has a row for each class, the start limits and the gate", () => {
    const text = markdown(report({ head: pair(() => 0.8), "base~aa": pair(() => 1) }, []), 0.9);
    expect(text).toMatch(/\| large \| \d\.\d{3} \| 0\.8\d\d \| 0\.\d{3} \| \d\.\d{3} \| within \|/);
    expect(text).toContain("The gate of the size classes: **pass**");
    expect(text.includes("The class large has a start limit")).toBe(JOBS.large.length < MINIMUM_JOBS);
  });
});
