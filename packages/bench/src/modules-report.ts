/**
 * This module makes the report of the bench of the Vex modules from its records. The functions have no input or output,
 * so the tests hold them.
 *
 * - The hashes show if the arms `hand` and `vex` give the same result on each case.
 * - `limitVerdict` of rigor-bench compares the ratio vex / hand of each case with `MODULE_LIMIT`. The noise of a case
 *   comes from its own A/A rounds, the pair (hand, hand).
 * - A case with more A/A noise than `MODULE_NOISE_CAP` cannot decide. A case that cannot decide does not pass.
 * - The column "no loss" tells if the interval of a case holds 1.0 or is below it.
 *
 * @packageDocumentation
 */

import { type Gate, gateOf, limitVerdict, type PairedTime } from "@mark1russell7/rigor-bench";
import type { HashLine } from "./report.ts";

/** The largest ratio vex / hand that the bench permits for each case. */
export const MODULE_LIMIT = 1.1;
/** The largest spread of the A/A rounds of a case, on a log scale. A case with more noise cannot decide. */
export const MODULE_NOISE_CAP = 0.1;

/** The read of one case. */
export interface ModuleRow {
  readonly case: string;
  readonly rounds: number;
  /** The median of the ratios vex / hand over the rounds. */
  readonly ratio: number;
  /** The ends of the interval of the median at the level 0.95. */
  readonly low: number;
  readonly high: number;
  /** The high end of the interval, with the noise of the A/A rounds. */
  readonly bound: number;
  /** `true` when the interval holds 1.0 or is below it. Then the bench shows no loss of the module. */
  readonly noLoss: boolean;
  readonly outcome: "within" | "beyond" | "cannot decide";
  /** `true` when each hash of the two arms is the same, `false` when they differ, and `undefined` when an arm has no hash. */
  readonly sameResult: boolean | undefined;
}

/** The report of the bench: the row of each case, the gate of the time and the cases with a bad result. */
export interface ModuleReport {
  readonly rows: readonly ModuleRow[];
  readonly gate: Gate;
  /** The names of the cases whose arms differ or have no hash. */
  readonly badResults: readonly string[];
}

/** This function compares the hashes of the two arms on one case. */
function sameResult(hashes: readonly HashLine[], id: string): boolean | undefined {
  const own = hashes.filter((line) => line.case === id);
  if (!own.some((line) => line.arm === "hand") || !own.some((line) => line.arm === "vex")) return undefined;
  return new Set(own.map((line) => line.hash)).size === 1;
}

/** This function makes the report of the cases `names`. A case with no record cannot decide, so the gate gives no pass. */
export function moduleReport(vex: readonly PairedTime[], aa: readonly PairedTime[], hashes: readonly HashLine[], names: readonly string[]): ModuleReport {
  const verdict = limitVerdict(vex, aa, { limit: MODULE_LIMIT, noiseCap: MODULE_NOISE_CAP, aaFrom: "rounds" });
  const rows = verdict.cases.map(({ case: id, ratio, low, high, bound, outcome }): ModuleRow => {
    const rounds = vex.filter((record) => record.case === id).length;
    return { case: id, rounds, ratio, low, high, bound, noLoss: low <= 1, outcome, sameResult: sameResult(hashes, id) };
  });
  const outcomeOf = (id: string): ModuleRow["outcome"] => rows.find((row) => row.case === id)?.outcome ?? "cannot decide";
  return {
    rows,
    gate: gateOf(names.map((id) => ({ case: id, outcome: outcomeOf(id) }))),
    badResults: names.filter((id) => sameResult(hashes, id) !== true),
  };
}

/** This function gives the report as Markdown for the summary of the job. */
export function moduleMarkdown({ rows, gate, badResults }: ModuleReport): string {
  return [
    "## The bench of the Vex modules",
    "",
    `The ratio is vex / hand. The limit of each case is ${String(MODULE_LIMIT)}.`,
    "",
    "| Case | Rounds | Ratio | Interval | Bound with noise | No loss | Outcome | Same result |",
    "| --- | ---: | ---: | --- | ---: | --- | --- | --- |",
    ...rows.map(
      (row) =>
        `| ${row.case} | ${String(row.rounds)} | ${row.ratio.toFixed(3)} | ${row.low.toFixed(3)} to ${row.high.toFixed(3)} | ${row.bound.toFixed(3)} | ${row.noLoss ? "yes" : "NO"} | ${row.outcome} | ${row.sameResult === undefined ? "no read" : row.sameResult ? "yes" : "NO"} |`,
    ),
    "",
    `- The gate of the time: **${gate.outcome}**. ${gate.reason}`,
    `- The gate of the results: **${badResults.length === 0 ? "pass" : "block"}**.${badResults.length === 0 ? "" : ` The arms differ, or an arm has no result, on: ${badResults.join(", ")}.`}`,
    "",
  ].join("\n");
}
