/**
 * One arm of the bench of the Vex modules in its own process: `node src/modules-arm.ts --arm <hand | vex> --case <id>`.
 * It makes the input of the case and times many calls with `timeArm` of `@mark1russell7/rigor-bench`. Then it prints one
 * JSON line. The line has the median time `ms` of a call, the hash of the result, the warm check and the memory peak.
 *
 * With the variable `BENCH_HASHES`, the arm also adds a line `{ arm, case, hash }` to that file.
 *
 * @packageDocumentation
 */

import fs from "node:fs";
import { timeArm } from "@mark1russell7/rigor-bench";
import { peakRss } from "@mark1russell7/rigor-bench/fresh";
import { canonicalHash } from "@mark1russell7/rigor-generators";
import { codeOf } from "./modules-code.ts";
import { MODULE_ARMS, type ModuleArm, moduleCaseOf } from "./modules.ts";

/** The counted samples of one process. */
const SAMPLES = 25;
/** The least time of one sample, in milliseconds. */
const SAMPLE_MS = 10;
/** The warm-up of a process, in milliseconds. V8 compiles the hot code in this time. */
const WARM_MS = 700;

const args = process.argv.slice(2);
const option = (key: string): string | undefined => {
  const index = args.indexOf(key);
  return index === -1 ? undefined : args[index + 1];
};
const isArm = (value: string | undefined): value is ModuleArm => MODULE_ARMS.some((arm) => arm === value);
const arm = option("--arm");
const id = option("--case");
if (!isArm(arm) || id === undefined) {
  console.error("Usage: node src/modules-arm.ts --arm <hand | vex> --case <id>");
  process.exit(2);
}
const run = moduleCaseOf(id).run(await codeOf(arm));
const hash = canonicalHash(run());
const { ms, warm } = timeArm(run, { samples: SAMPLES, targetMs: SAMPLE_MS, warmMs: WARM_MS });
const file = process.env["BENCH_HASHES"];
if (file !== undefined && file !== "") fs.appendFileSync(file, `${JSON.stringify({ arm, case: id, hash })}\n`);
console.log(JSON.stringify({ ms, hash, warm, peakRss: peakRss() }));
