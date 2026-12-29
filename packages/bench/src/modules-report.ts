/**
 * This module makes the report of the bench of the Vex modules from its records. The functions have no input or output,
 * so the tests hold them.
 *
 * - The hashes show if the arms `hand` and `vex` give the same result on each case.
 * - `limitVerdict` of rigor-bench compares the ratio vex / hand of each case with `MODULE_LIMIT`. The noise of a case
 *   comes from its own A/A rounds, the pair (hand, hand).
 * - A case with more A/A noise than `MODULE_NOISE_CAP` cannot decide. A case with the limit inside its interval cannot
 *   decide too. The report calls this "no verdict". It is not a pass and not a failure.
 * - A case with quiet A/A rounds and a median above the limit fails, also when the limit is inside its interval.
 * - A case with noisy A/A rounds fails when its loss is larger than the noise. For this, the low end of its interval is
 *   above the limit by more than the A/A spread.
 * - The column "no loss" tells if the interval of a case holds 1.0 or is below it.
 *
 * @packageDocumentation
 */

import { type Gate, type GateLine, gateLine, gateOf, limitVerdict, type PairedTime } from "@mark1russell7/rigor-bench";
import type { HashLine } from "./report.ts";

/** The largest ratio vex / hand that the bench permits for a case with no entry in `CASE_LIMITS`. */
export const MODULE_LIMIT = 1.1;
/**
 * The cases with a known loss, each with its own limit. The limit is the worst median of the CI runs, plus the spread.
 *
 * The loss of `shape-200` depends on the processor, and not on the date. The source is 23 CI runs from 2026-12-26 to
 * 2026-12-29. With the limit 1.1, the machine of a run decided the outcome. A lower loss lets this limit go down.
 *
 * | Processor | Runs | Largest median |
 * | --- | ---: | ---: |
 * | EPYC 7763 | 6 | 1.007 |
 * | EPYC 9V74 | 9 | 1.082 |
 * | EPYC 9V45 | 2 | 1.103 |
 * | Xeon 8370C | 2 | 1.061 |
 * | Xeon 6975P-C | 3 | 1.077 |
 * | Xeon 8573C | 1 | 1.120 |
 */
export const CASE_LIMITS: Readonly<Record<string, number>> = { "shape-200": 1.15 };
/** This function gives the limit of the case `id`. */
export const limitOf = (id: string): number => (Object.hasOwn(CASE_LIMITS, id) ? (CASE_LIMITS[id] ?? MODULE_LIMIT) : MODULE_LIMIT);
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
  /** The distance from the ratio to the bound, on a log scale: `log(bound / ratio)`. `modules-noise.ts` keeps it. */
  readonly width: number;
  /** The spread of the A/A rounds, on a log scale. */
  readonly spread: number;
  /** `true` when the interval holds 1.0 or is below it. Then the bench shows no loss of the module. */
  readonly noLoss: boolean;
  readonly outcome: "within" | "beyond" | "cannot decide";
  /** `true` when each hash of the two arms is the same, `false` when they differ, and `undefined` when an arm has no hash. */
  readonly sameResult: boolean | undefined;
}

/**
 * The outcome of the check. `no verdict` means that the noise is too high to tell if a case is in the limit. The job then
 * shows a warning and does not fail.
 */
export type ModuleOutcome = "pass" | "fail" | "no verdict";

/** The report of the bench: the row of each case, the gate of the time and the cases with a bad result. */
export interface ModuleReport {
  readonly rows: readonly ModuleRow[];
  readonly gate: Gate;
  /** The names of the cases whose arms differ or have no hash. */
  readonly badResults: readonly string[];
  /** The names of the cases with no record. More rounds do not repair them, so they fail the check. */
  readonly missing: readonly string[];
}

/** This function compares the hashes of the two arms on one case. */
function sameResult(hashes: readonly HashLine[], id: string): boolean | undefined {
  const own = hashes.filter((line) => line.case === id);
  if (!own.some((line) => line.arm === "hand") || !own.some((line) => line.arm === "vex")) return undefined;
  return new Set(own.map((line) => line.hash)).size === 1;
}

/** This function makes the report of the cases `names`. A case with no record cannot decide, so the gate gives no pass. */
export function moduleReport(vex: readonly PairedTime[], aa: readonly PairedTime[], hashes: readonly HashLine[], names: readonly string[]): ModuleReport {
  const readCase = (id: string): ReturnType<typeof limitVerdict>["cases"] =>
    limitVerdict(
      vex.filter((record) => record.case === id),
      aa.filter((record) => record.case === id),
      { limit: limitOf(id), noiseCap: MODULE_NOISE_CAP, aaFrom: "rounds" },
    ).cases;
  const cases = [...new Set(vex.map((record) => record.case))].flatMap(readCase);
  const rows = cases.map(({ case: id, ratio, low, high, bound, outcome, noiseCheck }): ModuleRow => {
    const rounds = vex.filter((record) => record.case === id).length;
    return { case: id, rounds, ratio, low, high, bound, width: Math.log(bound / ratio), spread: noiseCheck?.spread ?? Number.NaN, noLoss: low <= 1, outcome, sameResult: sameResult(hashes, id) };
  });
  const outcomeOf = (id: string): ModuleRow["outcome"] => rows.find((row) => row.case === id)?.outcome ?? "cannot decide";
  return {
    rows,
    gate: gateOf(names.map((id) => ({ case: id, outcome: outcomeOf(id) }))),
    badResults: names.filter((id) => sameResult(hashes, id) !== true),
    missing: names.filter((id) => !rows.some((row) => row.case === id)),
  };
}

/**
 * This function tells if a case is too slow. A case that is `beyond` is too slow. A case with quiet A/A rounds and a median
 * above the limit is too slow too. Noise is not the cause of its open outcome. With noisy A/A rounds, the low end of the
 * interval must be above the limit by more than the A/A spread. Thus noise cannot hide a large loss.
 */
function tooSlow({ case: id, outcome, ratio, low, spread }: ModuleRow): boolean {
  if (outcome !== "cannot decide") return outcome === "beyond";
  return spread <= MODULE_NOISE_CAP ? ratio > limitOf(id) : low * Math.exp(-spread) > limitOf(id);
}

/**
 * This function gives the outcome of the check. A slow case, a bad result and a case with no record are a failure. When
 * the only fault is the noise, the outcome is `no verdict`. With `timed` false, the run has too few rounds for a verdict,
 * and only the results decide.
 */
export function moduleOutcome({ rows, gate, badResults, missing }: ModuleReport, timed = true): ModuleOutcome {
  if (badResults.length > 0 || missing.length > 0) return "fail";
  if (!timed || gate.outcome === "pass") return "pass";
  return rows.some((row) => tooSlow(row)) ? "fail" : "no verdict";
}

/** This function gives the line for the check of the run: an error for a failure, a warning for no verdict, or no line. */
export function moduleLine(report: ModuleReport): GateLine | undefined {
  const { rows, gate, badResults, missing } = report;
  const failed = moduleOutcome(report) === "fail";
  const bad = new Set([...badResults, ...missing]);
  const cases = [...rows.map((row) => ({ case: row.case, outcome: bad.has(row.case) || tooSlow(row) ? "beyond" : row.outcome })), ...missing.map((id) => ({ case: id, outcome: "beyond" }))];
  const reason = bad.size > 0 ? `The arms differ, or an arm has no result, on: ${[...bad].join(", ")}.` : gate.reason;
  return gateLine(cases, { title: failed ? "the Vex modules fail the bench" : "no verdict on the time of the Vex modules", enforced: failed, reason });
}

/** This function gives the word of a case in the table. For no verdict, it tells the cause. */
function outcomeText(row: ModuleRow): string {
  if (row.outcome !== "cannot decide") return row.outcome;
  if (tooSlow(row)) return row.spread > MODULE_NOISE_CAP ? "too slow: the loss is larger than the noise" : "too slow: the median is above the limit";
  return row.spread > MODULE_NOISE_CAP ? `no verdict: the A/A spread is ${row.spread.toFixed(3)}` : "no verdict: the limit is in the interval";
}

/** This function gives the report as Markdown for the summary of the job. */
export function moduleMarkdown({ rows, gate, badResults, missing }: ModuleReport): string {
  return [
    "## The bench of the Vex modules",
    "",
    `The ratio is vex / hand. The limit of a case is ${String(MODULE_LIMIT)} (${Object.entries(CASE_LIMITS).map(([id, limit]) => `${id}: ${String(limit)}`).join(", ")}), and the largest A/A spread is ${String(MODULE_NOISE_CAP)}.`,
    "",
    "| Case | Rounds | Ratio | Interval | Bound with noise | No loss | Outcome | Same result |",
    "| --- | ---: | ---: | --- | ---: | --- | --- | --- |",
    ...rows.map(
      (row) =>
        `| ${row.case} | ${String(row.rounds)} | ${row.ratio.toFixed(3)} | ${row.low.toFixed(3)} to ${row.high.toFixed(3)} | ${row.bound.toFixed(3)} | ${row.noLoss ? "yes" : "NO"} | ${outcomeText(row)} | ${row.sameResult === undefined ? "no read" : row.sameResult ? "yes" : "NO"} |`,
    ),
    "",
    `- The gate of the time: **${gate.outcome !== "no read" ? gate.outcome : rows.some((row) => tooSlow(row)) ? "fail" : missing.length > 0 ? "no read" : "no verdict"}**. ${gate.reason}`,
    ...(missing.length === 0 ? [] : [`- **No record** of: ${missing.join(", ")}.`]),
    `- The gate of the results: **${badResults.length === 0 ? "pass" : "block"}**.${badResults.length === 0 ? "" : ` The arms differ, or an arm has no result, on: ${badResults.join(", ")}.`}`,
    "",
  ].join("\n");
}
