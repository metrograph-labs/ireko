/**
 * The bench of the Vex modules: `node src/modules-bench.ts --out <folder> [--rounds 10] [--cases <id,id>]`.
 *
 * It starts each arm of each case and round in a fresh process with `freshRun` of `@mark1russell7/rigor-bench`. The
 * pairs are (hand, vex) and the A/A pair (hand, hand). The arm `hand` is the code of the entry `ireko`, and the arm
 * `vex` is the code of the entry `ireko/shapes`. The two arms are the source of this commit.
 *
 * The value of `--rounds` is for a case with the long timing. The other cases have more rounds: `repeats` of their timing is
 * the factor. Their processes are short, and their noise is different from process to process.
 *
 * It writes the records of each pair, the skips, the hashes, the facts of the computer and the report. The workflow
 * `bench-modules.yml` starts it in CI. Do not start a full bench on a shared computer.
 *
 * The exit code is 1 in these conditions:
 * - The arms differ on a case.
 * - A case is slower than its limit, or a case has no read.
 *
 * A bench with fewer rounds than a verdict needs does not gate on the time.
 *
 * @packageDocumentation
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { type FreshRecord, type FreshRun, freshRun } from "@mark1russell7/rigor-bench/fresh";
import { moduleMarkdown, moduleReport } from "./modules-report.ts";
import { MODULE_CASES, type ModuleArm, moduleCaseOf, roundGroups } from "./modules.ts";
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
const runs: FreshRun[] = [];
for (const group of roundGroups(cases, rounds)) runs.push(await freshRun({ base: side("hand"), candidates: [side("vex")], ...group, timeoutMs: TIMEOUT_MS, overLimit: "skip" }));
const env = runs[0]?.env;
/** This function gives the records of a pair in the order of the cases. */
const recordsOf = (pair: string): FreshRecord[] => cases.flatMap((id) => runs.flatMap(({ pairs }) => pairs[pair] ?? []).filter((record) => record.case === id));
const [vex, aa] = [recordsOf("vex"), recordsOf("hand~aa")];
const skipped = runs.flatMap((run) => run.skipped);

for (const [pair, records] of [["vex", vex], ["hand~aa", aa]] as const) fs.writeFileSync(path.join(out, `records-${pair}.jsonl`), records.map((record) => `${JSON.stringify(record)}\n`).join(""));
fs.writeFileSync(path.join(out, "env.json"), `${JSON.stringify(env, null, 2)}\n`);
const result = moduleReport(vex, aa, hashLines(fs.readFileSync(hashFile, "utf8")), cases);
fs.writeFileSync(path.join(out, "report.json"), `${JSON.stringify({ env, skipped, ...result }, null, 2)}\n`);
const text = moduleMarkdown(result);
fs.writeFileSync(path.join(out, "report.md"), text);
console.log(text);

if (result.badResults.length > 0) process.exitCode = 1;
if (rounds < GATE_ROUNDS) console.log(`No gate on the time: it needs ${String(GATE_ROUNDS)} rounds or more.`);
else if (result.gate.outcome !== "pass") process.exitCode = 1;
