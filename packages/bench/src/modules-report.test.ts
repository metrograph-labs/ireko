import type { PairedTime } from "@mark1russell7/rigor-bench";
import { describe, expect, it } from "vitest";
import { MODULE_LIMIT, type ModuleRecord, moduleMarkdown, moduleReport } from "./modules-report.ts";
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
