import type { PairedTime } from "@mark1russell7/rigor-bench";
import { describe, expect, it } from "vitest";
import { MODULE_LIMIT, MODULE_NOISE_CAP, moduleLine, moduleMarkdown, moduleOutcome, type ModuleRecord, type ModuleReport, moduleReport } from "./modules-report.ts";
import type { HashLine } from "./report.ts";

const ROUNDS = 10;
/** The records of one case: the arm `b` takes `ratio` times the time of the arm `a`, with a small change in each round. */
const records = (id: string, ratio: number, noise = 0.004): PairedTime[] =>
  Array.from({ length: ROUNDS }, (_, round) => ({ case: id, round, first: round % 2 === 0 ? "a" : "b", a: 1, b: ratio * (1 + noise * ((round % 5) - 2)) }));
const hashes = (id: string, vex = "same"): HashLine[] => [
  { arm: "hand", case: id, hash: "same" },
  { arm: "vex", case: id, hash: vex },
  { arm: "hand", case: id, hash: "same" },
];

/** This function gives the report of the cases `names` when only `tree-12` has records. */
const run = (names: readonly string[], vex = "same", noise = 0.004): ModuleReport => moduleReport(records("tree-12", 1), records("tree-12", 1, noise), hashes("tree-12", vex), names);

/** This function gives the report of a case at `ratio` times the hand code, with A/A rounds above the noise cap. */
const noisyRun = (ratio: number): ModuleReport => moduleReport(records("pass-1111", ratio), records("pass-1111", 1, 0.06), hashes("pass-1111"), ["pass-1111"]);

describe("the report of the bench of the Vex modules", () => {
  it("passes a case at the time of the hand code, and tells that it has no loss", () => {
    const { rows, gate, badResults } = moduleReport(records("tree-12", 0.98), records("tree-12", 1), hashes("tree-12"), ["tree-12"]);
    expect(gate.outcome).toBe("pass");
    expect(badResults).toEqual([]);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ case: "tree-12", rounds: ROUNDS, noLoss: true, outcome: "within", sameResult: true });
    expect(rows[0]?.ratio).toBeCloseTo(0.98, 2);
  });

  it("passes a case in the limit with a loss, and shows the loss", () => {
    const { rows, gate } = moduleReport(records("tree-12", 1.05), records("tree-12", 1), hashes("tree-12"), ["tree-12"]);
    expect(gate.outcome).toBe("pass");
    expect(rows[0]?.noLoss).toBe(false);
  });

  it("blocks when one case is slower than the limit", () => {
    const vex = [...records("tree-12", 1), ...records("shape-200", MODULE_LIMIT + 0.6)];
    const aa = [...records("tree-12", 1), ...records("shape-200", 1)];
    const { gate } = moduleReport(vex, aa, [...hashes("tree-12"), ...hashes("shape-200")], ["tree-12", "shape-200"]);
    expect(gate.outcome).toBe("block");
    expect(gate.blocks).toEqual(["shape-200"]);
  });

  it("gives no read for a case with much noise, and for a case with no record", () => {
    expect(moduleReport(records("tree-12", 1), records("tree-12", 1, 0.2), hashes("tree-12"), ["tree-12"]).gate.outcome).toBe("no read");
    const missing = moduleReport(records("tree-12", 1), records("tree-12", 1), hashes("tree-12"), ["tree-12", "tree-200"]);
    expect(missing.gate).toMatchObject({ outcome: "no read", noRead: ["tree-200"] });
    expect(missing.badResults).toEqual(["tree-200"]);
  });

  it("counts the processes of a case that were not warm, in both pairs", () => {
    const withWarm = (id: string, a: number, b: number): ModuleRecord[] => records(id, 1).map((record, round) => (round === 0 ? { ...record, fields: { a: { warm: a }, b: { warm: b } } } : record));
    const { rows, gate } = moduleReport([...withWarm("tree-12", 0.67, 1.2), ...records("tree-200", 1)], [...withWarm("tree-12", 1.02, 0.85), ...records("tree-200", 1)], [...hashes("tree-12"), ...hashes("tree-200")], ["tree-12", "tree-200"]);
    expect(rows.map((row) => row.unsteady)).toEqual([3, 0]);
    // The count shows the cause of a noisy case. The verdict comes from the times only.
    expect(gate.outcome).toBe("pass");
  });

  it("tells no verdict for noise, and it does not fail and does not pass", () => {
    const noisy = moduleReport(records("pass-1111", 0.95), records("pass-1111", 1, 0.2), hashes("pass-1111"), ["pass-1111"]);
    expect(moduleOutcome(noisy)).toBe("no verdict");
    expect(moduleLine(noisy)).toMatchObject({ level: "warning" });
    expect(moduleMarkdown(noisy)).toMatch(/\| no verdict: the A\/A spread is 0\.\d{3} \|/);
    expect(moduleMarkdown(noisy)).toContain("- The gate of the time: **no verdict**.");
    // The A/A rounds are quiet, but the interval of the case holds the limit.
    const near = moduleReport(records("shape-200", MODULE_LIMIT - 0.01, 0.01), records("shape-200", 1), hashes("shape-200"), ["shape-200"]);
    expect(moduleOutcome(near)).toBe("no verdict");
    expect(moduleMarkdown(near)).toContain("| no verdict: the limit is in the interval |");
  });

  it("fails for a slow case, also when another case has too much noise", () => {
    const vex = [...records("pass-1111", 0.95), ...records("shape-200", MODULE_LIMIT + 0.1)];
    const aa = [...records("pass-1111", 1, 0.2), ...records("shape-200", 1)];
    const slow = moduleReport(vex, aa, [...hashes("pass-1111"), ...hashes("shape-200")], ["pass-1111", "shape-200"]);
    expect(moduleOutcome(slow)).toBe("fail");
    expect(moduleLine(slow)).toMatchObject({ level: "error" });
  });

  it("fails for a median above the limit when the A/A rounds are quiet, also when the interval holds the limit", () => {
    const over = moduleReport(records("shape-200", MODULE_LIMIT + 0.01, 0.01), records("shape-200", 1), hashes("shape-200"), ["shape-200"]);
    expect(over.rows[0]?.outcome).toBe("cannot decide");
    expect(moduleOutcome(over)).toBe("fail");
    expect(moduleLine(over)).toMatchObject({ level: "error" });
    expect(moduleMarkdown(over)).toContain("| too slow: the median is above the limit |");
    expect(moduleMarkdown(over)).toContain("- The gate of the time: **fail**.");
    // With noisy A/A rounds, the same median tells nothing.
    const noisy = moduleReport(records("shape-200", MODULE_LIMIT + 0.01, 0.01), records("shape-200", 1, 0.2), hashes("shape-200"), ["shape-200"]);
    expect(moduleOutcome(noisy)).toBe("no verdict");
  });

  it("fails for a loss that is larger than the noise, also when the A/A rounds are above the noise cap", () => {
    const slow = noisyRun(1.6);
    const spread = slow.rows[0]?.spread ?? 0;
    expect(slow.rows[0]).toMatchObject({ outcome: "cannot decide" });
    expect(spread).toBeGreaterThan(MODULE_NOISE_CAP);
    expect(moduleOutcome(slow)).toBe("fail");
    expect(moduleLine(slow)).toMatchObject({ level: "error" });
    expect(moduleMarkdown(slow)).toContain("| too slow: the loss is larger than the noise |");
    // The line between the two outcomes is the limit with the A/A spread of the case.
    expect(moduleOutcome(noisyRun(MODULE_LIMIT * Math.exp(spread) * 1.02))).toBe("fail");
    expect(moduleOutcome(noisyRun(MODULE_LIMIT * Math.exp(spread) * 0.98))).toBe("no verdict");
  });

  it("fails for a different result and for a case with no record, and a pass has no line", () => {
    expect(moduleOutcome(run(["tree-12"]))).toBe("pass");
    expect(moduleLine(run(["tree-12"]))).toBeUndefined();
    expect(moduleOutcome(run(["tree-12"], "other", 0.2))).toBe("fail");
    expect(moduleLine(run(["tree-12"], "other"))).toMatchObject({ level: "error" });
    expect(moduleLine(run(["tree-12", "tree-200"]))).toMatchObject({ level: "error" });
    expect(moduleOutcome({ ...run(["tree-12", "tree-200"]), badResults: [] })).toBe("fail");
    expect(moduleMarkdown(run(["tree-12", "tree-200"]))).toContain("- **No record** of: tree-200.");
    expect(moduleMarkdown(run(["tree-12", "tree-200"]))).toContain("- The gate of the time: **no read**.");
  });

  it("does not read the time of a run with too few rounds, but reads its results", () => {
    const slow = moduleReport(records("tree-12", 2), records("tree-12", 1), hashes("tree-12"), ["tree-12"]);
    expect(moduleOutcome(slow, false)).toBe("pass");
    expect(moduleOutcome({ ...slow, badResults: ["tree-12"] }, false)).toBe("fail");
  });

  it("gives the width of each case for the record of the noise", () => {
    const [row] = moduleReport(records("tree-12", 0.98), records("tree-12", 1), hashes("tree-12"), ["tree-12"]).rows;
    expect(row?.width).toBeCloseTo(Math.log((row?.bound ?? 0) / (row?.ratio ?? 1)), 12);
    expect(row?.spread).toBeGreaterThan(0);
  });

  it("names each case whose arms differ, and each case with a hash of one arm only", () => {
    const vex = [...records("tree-12", 1), ...records("tree-200", 1)];
    const lines = [...hashes("tree-12", "other"), { arm: "hand", case: "tree-200", hash: "same" }];
    const result = moduleReport(vex, vex, lines, ["tree-12", "tree-200"]);
    expect(result.rows.map((row) => row.sameResult)).toEqual([false, undefined]);
    expect(result.badResults).toEqual(["tree-12", "tree-200"]);
  });

  it("gives the rows and the gates as Markdown", () => {
    const pass = moduleMarkdown(moduleReport(records("tree-12", 1), records("tree-12", 1), hashes("tree-12"), ["tree-12"]));
    expect(pass).toMatch(/\| tree-12 \| 10 \| 1\.000 \| .* \| yes \| 0 \| within \| yes \|/);
    expect(pass).toContain("- The gate of the results: **pass**.\n");
    const block = moduleMarkdown(moduleReport(records("tree-12", 1.5), records("tree-12", 1), hashes("tree-12", "other"), ["tree-12"]));
    expect(block).toMatch(/\| NO \| 0 \| beyond \| NO \|/);
    expect(block).toContain("on: tree-12.");
    expect(moduleMarkdown(moduleReport(records("tree-12", 1), records("tree-12", 1), [], ["tree-12"]))).toContain("| within | no read |");
  });
});
