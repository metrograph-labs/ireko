/**
 * The rounds of the bench of the Vex modules. Each case has the rounds of the first read. The cases of 1,111 nodes had
 * more noise than the others. They get more rounds when the record of the noise asks for them:
 *
 * - `startChoice` of `@mark1russell7/rigor-bench` gives the count from the earlier runs in `modules-noise.ts`. The wanted
 *   width is `MODULE_WIDTH`. With this width, a case that takes the time of the hand code has its bound in the limit.
 * - The count depends on the case and on the model of the processor. It does not depend on the result of the run, so the
 *   bench cannot look for a good result.
 * - `timedRounds` adds the rounds in small steps. It starts no step whose estimated end is after the limit of the total time.
 *
 * More rounds make the interval of the median narrower. They do not make the spread of one round smaller. Thus a case
 * with a spread above `MODULE_NOISE_CAP` still has no verdict. A longer warm-up can make the spread smaller. The one run of
 * `layout-1111` with `LONG_TIMING` has a width of 0.022, so its count is the first rounds. `pass-1111` has no run with this
 * timing yet, and its count is an estimate from the other cases.
 *
 * @packageDocumentation
 */

import { type NoiseModel, noiseModel, startChoice, type StartChoice } from "@mark1russell7/rigor-bench";
import type { FreshRun } from "@mark1russell7/rigor-bench/fresh";
import type { NoiseRun } from "./modules-noise.ts";
import { MODULE_LIMIT } from "./modules-report.ts";

/**
 * The cases that get the computed rounds: the two layouts of 1,111 nodes. Two other cases had wide reads:
 *
 * - `tree-1000` takes approximately 0.7 times the time of the hand code, so a wide bound is still in the limit.
 * - `pass-mixed` had so much noise with the short warm-up that 40 rounds were not enough. More minutes gave no verdict.
 */
export const COMPUTED_CASES: readonly string[] = ["layout-1111", "pass-1111"];
/** The wanted width of a case on a log scale: the distance from the time of the hand code to the limit. */
export const MODULE_WIDTH: number = Math.log(MODULE_LIMIT);
/** The largest count of rounds of a case. */
export const MOST_ROUNDS = 40;
/** The rounds of one step. An even count keeps the two orders of the arms equal. */
export const STEP_ROUNDS = 2;
/** The limit of the total time of the bench, in milliseconds. The job of the workflow stops after 30 minutes. */
export const BUDGET_MS: number = 25 * 60_000;

/** This function fits the noise model of the harness on the widths of the earlier runs. */
export function widthModel(runs: readonly NoiseRun[]): NoiseModel {
  return noiseModel(runs.flatMap(({ cpu, rounds, widths }) => Object.entries(widths).map(([gate, spread]) => ({ gate, cpu, rounds, spread }))));
}

/**
 * This function gives the choice of the rounds for each case of `cases` that is in `COMPUTED_CASES`. The smallest count is
 * `first`, the rounds of the first read.
 */
export function roundPlan(model: NoiseModel, cpu: string, cases: readonly string[], first: number): ReadonlyMap<string, StartChoice> {
  const rounds = [first];
  for (let count = first + STEP_ROUNDS; count <= MOST_ROUNDS; count += STEP_ROUNDS) rounds.push(count);
  return new Map(cases.filter((id) => COMPUTED_CASES.includes(id)).map((id) => [id, startChoice(model, { gate: id, cpu, cap: MODULE_WIDTH, rounds })]));
}

/** The parts of `timedRounds`. A test gives its own clock and its own runs. */
export interface TimedRoundsOptions {
  readonly cases: readonly string[];
  /** The rounds of the first read of each case. */
  readonly rounds: number;
  /** The limit of the total time, in milliseconds. */
  readonly budgetMs: number;
  /** This function gives the wanted rounds of the cases that need more than `rounds`, for a model of the processor. */
  readonly wanted: (cpu: string) => ReadonlyMap<string, number>;
  /** This function times the cases for `rounds` rounds. The first of these rounds has the number `roundOffset`. */
  readonly run: (cases: readonly string[], rounds: number, roundOffset: number) => Promise<FreshRun>;
  /** The clock, in milliseconds. */
  readonly now: () => number;
}

/** The records of a bench, and the cases that the limit of the time stopped. */
export interface TimedRounds {
  readonly run: FreshRun;
  /** The cases with fewer rounds than the wanted count, because no time was left. */
  readonly stopped: readonly string[];
}

/** This function puts the records of a step after the records of the earlier rounds. */
function joined(all: FreshRun, step: FreshRun): FreshRun {
  const pairs = Object.fromEntries(Object.entries(all.pairs).map(([id, records]) => [id, [...records, ...(step.pairs[id] ?? [])]]));
  return { ...all, pairs, skipped: [...all.skipped, ...step.skipped] };
}

/**
 * This function times each case for the first rounds. Then it adds rounds to the cases of `wanted`, one step at a time.
 * A step starts only when its estimated end is before the limit of the total time.
 */
export async function timedRounds({ cases, rounds, budgetMs, wanted, run, now }: TimedRoundsOptions): Promise<TimedRounds> {
  const start = now();
  let all = await run(cases, rounds, 0);
  const plan = wanted(all.env.cpu);
  // A case of 1,111 nodes takes more time than the mean case, so the first estimate is two times the mean.
  let perRound = (2 * (now() - start)) / (cases.length * rounds);
  for (let done = rounds; ; done += STEP_ROUNDS) {
    const skipped = new Set(all.skipped.map((skip) => skip.case));
    const open = cases.filter((id) => (plan.get(id) ?? 0) > done && !skipped.has(id));
    if (open.length === 0) return { run: all, stopped: [] };
    const before = now();
    if (before - start + perRound * open.length * STEP_ROUNDS > budgetMs) return { run: all, stopped: open };
    // oxlint-disable-next-line no-await-in-loop -- two steps at the same time would disturb each other's time.
    all = joined(all, await run(open, STEP_ROUNDS, done));
    perRound = Math.max(perRound, (now() - before) / (open.length * STEP_ROUNDS));
  }
}
