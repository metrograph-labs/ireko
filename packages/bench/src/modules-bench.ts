/**
 * The bench of the Vex modules: `node src/modules-bench.ts --out <folder> [--rounds 10] [--cases <id,id>]`.
 *
 * It starts each arm of each case and round in a fresh process with `freshRun` of `@mark1russell7/rigor-bench`. The
 * pairs are (hand, vex) and the A/A pair (hand, hand). The arm `hand` is the code of the entry `ireko`, and the arm
 * `vex` is the code of the entry `ireko/shapes`. The two arms are the source of this commit.
 *
 * `--rounds` gives the first rounds of each case. The cases of 1,111 nodes get more rounds when `modules-rounds.ts` computes
 * them from the noise of earlier runs, in a limit of the total time.
 *
 * It writes the records of each pair, the skips, the hashes, the facts of the computer and the report. The workflow
 * `bench-modules.yml` starts it in CI. Do not start a full bench on a shared computer.
 *
 * The exit code is 1 in these conditions:
 * - The arms differ on a case.
 * - A case is slower than its limit.
 * - A case has no record.
 *
 * When the noise is too high for a verdict, the bench prints `no verdict` as a warning, and the exit code is 0. This is
 * not a pass. A bench with fewer rounds than a verdict needs does not gate on the time.
 *
 * @packageDocumentation
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeGateLine } from "@mark1russell7/rigor-bench";
import { freshRun } from "@mark1russell7/rigor-bench/fresh";
import { NOISE_RUNS } from "./modules-noise.ts";
import { moduleLine, moduleMarkdown, moduleOutcome, moduleReport } from "./modules-report.ts";
import { BUDGET_MS, MODULE_WIDTH, roundPlan, timedRounds, widthModel } from "./modules-rounds.ts";
import { MODULE_CASES, type ModuleArm, moduleCaseOf } from "./modules.ts";
import { hashLines } from "./report.ts";

/** The fewest rounds of a verdict: the interval of a median at the level 0.95 needs them. */
const GATE_ROUNDS = 6;
/** The longest time of one process, in milliseconds. */
const TIMEOUT_MS = 60_000;

const args = process.argv.slice(2);
const option = (key: string): string | undefined => {
  const index = args.indexOf(key);
  return index === -1 ? undefined : args[index + 1];
};
const out = option("--out");
const rounds = Number(option("--rounds") ?? "10");
const listed = option("--cases") ?? "";
if (out === undefined || !Number.isSafeInteger(rounds) || rounds < 1) {
  console.error("Usage: node src/modules-bench.ts --out <folder> [--rounds 10] [--cases <id,id>]");
  process.exit(2);
}
const cases = listed === "" ? MODULE_CASES.map((entry) => entry.id) : listed.split(",").map((id) => moduleCaseOf(id).id);
fs.mkdirSync(out, { recursive: true });
const hashFile = path.resolve(out, "hashes.jsonl");
fs.writeFileSync(hashFile, "");
process.env["BENCH_HASHES"] = hashFile;

const arm = path.join(path.dirname(fileURLToPath(import.meta.url)), "modules-arm.ts");
const side = (id: ModuleArm): { id: ModuleArm; command: string[] } => ({ id, command: [process.execPath, arm, "--arm", id] });
const timed = rounds >= GATE_ROUNDS;
const { run, stopped } = await timedRounds({
  cases,
  rounds,
  budgetMs: BUDGET_MS,
  now: () => performance.now(),
  // As in one run of the harness, a process that is too slow skips its case only in the first read. Later it is an error.
  run: (ids, count, roundOffset) =>
    freshRun({ base: side("hand"), candidates: [side("vex")], cases: ids, rounds: count, roundOffset, timeoutMs: TIMEOUT_MS, overLimit: roundOffset === 0 ? "skip" : "error" }),
  wanted: (cpu) => {
    if (!timed) return new Map();
    const plan = roundPlan(widthModel(NOISE_RUNS), cpu, cases, rounds);
    for (const [id, choice] of plan) console.log(`${id}: ${String(choice.rounds)} rounds. The estimated width is ${choice.estimate.high.toFixed(3)} or less, and the wanted width is ${MODULE_WIDTH.toFixed(3)}.`);
    return new Map([...plan].map(([id, choice]) => [id, choice.rounds]));
  },
});
const { env, pairs, skipped } = run;

for (const [pair, records] of Object.entries(pairs)) fs.writeFileSync(path.join(out, `records-${pair}.jsonl`), records.map((record) => `${JSON.stringify(record)}\n`).join(""));
fs.writeFileSync(path.join(out, "env.json"), `${JSON.stringify(env, null, 2)}\n`);
const result = moduleReport(pairs["vex"] ?? [], pairs["hand~aa"] ?? [], hashLines(fs.readFileSync(hashFile, "utf8")), cases);
fs.writeFileSync(path.join(out, "report.json"), `${JSON.stringify({ env, skipped, stopped, ...result }, null, 2)}\n`);
const text = moduleMarkdown(result);
fs.writeFileSync(path.join(out, "report.md"), text);
console.log(text);

if (stopped.length > 0) console.log(`The limit of ${String(BUDGET_MS / 60_000)} minutes stopped the rounds of: ${stopped.join(", ")}.`);
const outcome = moduleOutcome(result, timed);
if (outcome === "fail") process.exitCode = 1;
if (timed) writeGateLine(moduleLine(result));
else console.log(`No gate on the time: it needs ${String(GATE_ROUNDS)} rounds or more.`);
