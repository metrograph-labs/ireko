/**
 * The limits of the size classes, from the jobs of `bench-relax.yml` on `main`. The values are data, and the rule is code.
 *
 * - The limit of a class is the worst bound of 5 or more jobs plus their spread (`runLimit` of rigor-bench).
 * - The noise cap is the worst A/A spread of the same jobs plus the distance from the median to it. A job with more
 *   noise cannot decide, so it does not pass.
 *
 * - A class with fewer than 5 jobs has its start limit. For the large pictures it is 1, the time of
 *   ireko 0.2.4. Such a limit does not hold the full gain.
 *
 * Each job writes its values to `classes` of `report.json`. To make a limit new, put the values of the jobs in `JOBS`.
 * Do not raise a limit by hand.
 *
 * @packageDocumentation
 */

import { runLimit } from "@mark1russell7/rigor-bench";
import type { GatedId } from "./scene.ts";

/** The values of one class in one job. */
export interface ClassJob {
  /** The high end of the interval of the ratio head / base, with the A/A noise of the class. The gate compares it with the limit. */
  readonly bound: number;
  /** The A/A spread of the class, on a log scale. */
  readonly spread: number;
}

/** The limits of one class. */
export interface ClassLimits {
  /** The largest ratio head / base that passes. */
  readonly limit: number;
  /** The largest A/A spread of a job that can pass. */
  readonly noiseCap: number;
}

/** The fewest jobs that give a limit. */
export const MINIMUM_JOBS = 5;

/** The start limits: the limits of a class with fewer than `MINIMUM_JOBS` jobs. */
export const START: Readonly<Record<GatedId, ClassLimits>> = {
  // A small picture of 0.2.5 had 1.3 times the time of 0.2.4 at 50 boxes, and 1.1 times at 100 boxes.
  small: { limit: 1.5, noiseCap: 0.25 },
  large: { limit: 1, noiseCap: 0.15 },
};

/** The values of each class in the jobs on `main`. The jobs are of a commit with the cases of today, because another set of cases gives another ratio. */
export const JOBS: Readonly<Record<GatedId, readonly ClassJob[]>> = { small: [], large: [] };

/** This function gives the limits of a class from its jobs, or its start limits with fewer than `MINIMUM_JOBS` jobs. */
export function limitsOf(jobs: readonly ClassJob[], start: ClassLimits): ClassLimits {
  if (jobs.length < MINIMUM_JOBS) return start;
  return {
    limit: runLimit(jobs.map((job) => job.bound), { minimum: MINIMUM_JOBS }).limit,
    noiseCap: runLimit(jobs.map((job) => job.spread), { minimum: MINIMUM_JOBS, spread: "worse-half" }).limit,
  };
}

/** The limits of the gate. */
export const LIMITS: Readonly<Record<GatedId, ClassLimits>> = {
  small: limitsOf(JOBS.small, START.small),
  large: limitsOf(JOBS.large, START.large),
};
