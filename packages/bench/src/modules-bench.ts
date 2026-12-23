/**
 * The bench of the Vex modules: `node src/modules-bench.ts --out <folder> [--rounds 10] [--cases <id,id>]`.
 *
 * It starts each arm of each case and round in a fresh process with `freshRun` of `@mark1russell7/rigor-bench`. The
 * pairs are (hand, vex) and the A/A pair (hand, hand). The arm `hand` is the code of the entry `ireko`, and the arm
 * `vex` is the code of the entry `ireko/shapes`. The two arms are the source of this commit.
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

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { freshRun } from "@mark1russell7/rigor-bench/fresh";
import { moduleMarkdown, moduleReport } from "./modules-report.ts";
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
// For this commit only: the probe takes the place of the full bench, so this run has no verdict and it is red.
if (listed === "") {
  spawnSync(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), "modules-probe.ts"), "--out", out], { stdio: "inherit" });
  console.error("This commit has a probe in the place of the bench. It gives no verdict.");
  process.exit(1);
}
const hashFile = path.resolve(out, "hashes.jsonl");
fs.writeFileSync(hashFile, "");
process.env["BENCH_HASHES"] = hashFile;

const arm = path.join(path.dirname(fileURLToPath(import.meta.url)), "modules-arm.ts");
const side = (id: ModuleArm): { id: ModuleArm; command: string[] } => ({ id, command: [process.execPath, arm, "--arm", id] });
const { env, pairs, skipped } = await freshRun({ base: side("hand"), candidates: [side("vex")], cases, rounds, timeoutMs: TIMEOUT_MS, overLimit: "skip" });

for (const [pair, records] of Object.entries(pairs)) fs.writeFileSync(path.join(out, `records-${pair}.jsonl`), records.map((record) => `${JSON.stringify(record)}\n`).join(""));
fs.writeFileSync(path.join(out, "env.json"), `${JSON.stringify(env, null, 2)}\n`);
const result = moduleReport(pairs["vex"] ?? [], pairs["hand~aa"] ?? [], hashLines(fs.readFileSync(hashFile, "utf8")), cases);
fs.writeFileSync(path.join(out, "report.json"), `${JSON.stringify({ env, skipped, ...result }, null, 2)}\n`);
const text = moduleMarkdown(result);
fs.writeFileSync(path.join(out, "report.md"), text);
console.log(text);

if (result.badResults.length > 0) process.exitCode = 1;
if (rounds < GATE_ROUNDS) console.log(`No gate on the time: it needs ${String(GATE_ROUNDS)} rounds or more.`);
else if (result.gate.outcome !== "pass") process.exitCode = 1;
