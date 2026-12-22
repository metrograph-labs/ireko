/**
 * The time verdicts of the size classes of the bench. The functions have no input or output, so the tests hold them.
 *
 * Small and large pictures go in opposite directions, so one verdict over all sizes cannot decide. Each class has its
 * own verdict:
 *
 * - The record of a class in a round is the geometric mean of the times of its cases in that round, for each arm.
 *   Thus each case has the same weight, and a class has one ratio.
 * - `limitVerdict` of rigor-bench compares the class with its limit. The noise comes from the A/A rounds of the class.
 * - A job with more A/A noise than the noise cap of the class cannot decide. A job that cannot decide does not pass.
 *
 * @packageDocumentation
 */

import { aaStats, firstArm, gateOf, limitVerdict, type Gate, type LimitVerdict, type PairedTime } from "@mark1russell7/rigor-bench";
import { mean } from "@mark1russell7/rigor-statistics";
import { type ClassJob, type ClassLimits, LIMITS } from "./limits.ts";
import { CASES, type ClassId, GATED, type GatedId } from "./scene.ts";

/** This function gives the geometric mean of times: the time that gives each case the same weight in a ratio. */
const middle = (times: readonly number[]): number => Math.exp(mean(times.map((time) => Math.log(time))));

/** This function gives the records of one class: one record for each round that has each case of the class. */
export function classRecords(records: readonly PairedTime[], id: ClassId): PairedTime[] {
  const names = CASES.filter((spec) => spec.class === id).map((spec) => spec.id);
  const own = records.filter((record) => names.includes(record.case));
  const rounds = [...new Set(own.map((record) => record.round))].toSorted((a, b) => a - b);
  const full = rounds.map((round) => own.filter((record) => record.round === round)).filter((list) => list.length === names.length);
  // The cases of one round start with different arms, so the class has the turned order of its rounds.
  return full.map((list, round) => ({ case: id, round, first: firstArm(round, 0), a: middle(list.map((record) => record.a)), b: middle(list.map((record) => record.b)) }));
}

/** The read of one class. */
export interface ClassRead {
  readonly class: GatedId;
  readonly limits: ClassLimits;
  readonly verdict: LimitVerdict;
  /** The values of the job that a later limit uses, or `undefined` when a pair has no full round. */
  readonly job: ClassJob | undefined;
}

/** The reads of the classes with a limit, and the gate over them. */
export interface ClassGate {
  readonly reads: readonly ClassRead[];
  readonly gate: Gate;
}

/** This function gives the verdict of each gated class for the pair `head`, with the A/A pair of the job. */
export function classGate(head: readonly PairedTime[], aa: readonly PairedTime[], limits: Readonly<Record<GatedId, ClassLimits>> = LIMITS): ClassGate {
  const reads = GATED.map((id): ClassRead => {
    const own = classRecords(head, id), noise = classRecords(aa, id);
    const { limit, noiseCap } = limits[id];
    const verdict = limitVerdict(own, noise, { limit, noiseCap, aaFrom: "rounds" });
    const bound = verdict.cases[0]?.bound;
    const spread = noise.length === 0 ? undefined : aaStats(noise)[0]?.spread;
    return { class: id, limits: limits[id], verdict, job: bound === undefined || spread === undefined ? undefined : { bound, spread } };
  });
  return { reads, gate: gateOf(reads.map((read) => ({ case: read.class, outcome: read.verdict.outcome }))) };
}
