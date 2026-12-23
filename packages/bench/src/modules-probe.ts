/**
 * A probe of the noise of the bench of the Vex modules, for one CI run: `node src/modules-probe.ts --out <folder>`.
 * Each process times one arm of one case with one setting of the warm-up and the samples. It keeps each sample, the
 * garbage collections and the deopts of its two halves.
 *
 * @packageDocumentation
 */

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { timeArm } from "@mark1russell7/rigor-bench";
import { eventProbe } from "@mark1russell7/rigor-bench/fresh";
import { codeOf } from "./modules-code.ts";
import { type ModuleArm, moduleCaseOf } from "./modules.ts";

const CASES = ["tree-200-shapes", "shape-200", "layout-1111"];
const SETTINGS = [
  { warmMs: 700, samples: 25 },
  { warmMs: 3000, samples: 25 },
  { warmMs: 3000, samples: 75 },
];
const ROUNDS = 8;

const [mode, ...rest] = process.argv.slice(2);
if (mode === "--child") {
  const [arm, id, warmMs, samples] = rest as [ModuleArm, string, string, string];
  const run = moduleCaseOf(id).run(await codeOf(arm));
  const probe = eventProbe({ deopt: true });
  const time = timeArm(run, { samples: Number(samples), targetMs: 10, warmMs: Number(warmMs), mark: probe.mark });
  console.log(JSON.stringify({ ...time, ...(await probe.events(Number(samples))) }));
} else {
  const folder = rest[0] ?? ".";
  const out = path.join(folder, "probe.jsonl");
  const cpu = os.cpus()[0]?.model;
  for (let round = 0; round < ROUNDS; round++) {
    for (const id of CASES) {
      for (const { warmMs, samples } of SETTINGS) {
        const arms: ModuleArm[] = round % 2 === 0 ? ["hand", "vex", "hand"] : ["vex", "hand", "hand"];
        for (const [place, arm] of arms.entries()) {
          const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), "--child", arm, id, String(warmMs), String(samples)], { encoding: "utf8", timeout: 60_000 });
          if (child.status !== 0) throw new Error(child.stderr);
          fs.appendFileSync(out, `${JSON.stringify({ cpu, round, place, arm, case: id, warmMs, samples, read: JSON.parse(child.stdout.trim().split("\n").at(-1) ?? "") })}\n`);
        }
      }
    }
  }
  // One CPU profile of each arm shows where the time of the case shape-200 goes.
  for (const arm of ["hand", "vex"]) {
    const flags = ["--cpu-prof", "--cpu-prof-interval", "200", "--cpu-prof-dir", path.join(folder, `profile-${arm}`)];
    spawnSync(process.execPath, [...flags, fileURLToPath(import.meta.url), "--child", arm, "shape-200", "3000", "100"], { timeout: 60_000 });
  }
}
