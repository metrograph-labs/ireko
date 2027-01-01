import { noiseModelCheck, type PairedTime } from "@mark1russell7/rigor-bench";
import { type FreshRun, freshRun } from "@mark1russell7/rigor-bench/fresh";
import { describe, expect, it } from "vitest";
import { NOISE_RUNS } from "./modules-noise.ts";
import { BUDGET_MS, COMPUTED_CASES, MODULE_WIDTH, MOST_ROUNDS, roundPlan, STEP_ROUNDS, timedRounds, widthModel } from "./modules-rounds.ts";
import { MODULE_CASES } from "./modules.ts";

const CPU = "AMD EPYC 7763 64-Core Processor";
const NAMES = MODULE_CASES.map((entry) => entry.id);

/** The check of the model makes one fit for each read of the record. With the coverage of V8 this took 27 s in CI. */
const CHECK_TIMEOUT_MS = 120_000;

/** This function gives the rounds of `layout-1111` when each width of the record is `factor` times as large. */
function scaled(factor: number): number | undefined {
  const runs = NOISE_RUNS.map((run) => ({ ...run, widths: Object.fromEntries(Object.entries(run.widths).map(([id, width]) => [id, width * factor])) }));
  return roundPlan(widthModel(runs), CPU, ["layout-1111"], 10).get("layout-1111")?.rounds;
}

describe("the computed rounds of the bench of the Vex modules", () => {
  it("are enough for each case of 1,111 nodes, and with the long warm-up they are the first rounds, on each processor of the record and on a new one", () => {
    const model = widthModel(NOISE_RUNS);
    for (const cpu of [...new Set(NOISE_RUNS.map((run) => run.cpu)), "a new processor"]) {
      const plan = roundPlan(model, cpu, NAMES, 10);
      expect([...plan.keys()]).toEqual(COMPUTED_CASES);
      for (const choice of plan.values()) {
        expect(choice.enough).toBe(true);
        expect(choice.rounds).toBe(10);
        expect(choice.estimate.high).toBeLessThanOrEqual(MODULE_WIDTH);
      }
    }
  });

  it("grow with the noise of the earlier runs, and a quiet case keeps the first rounds", () => {
    expect(scaled(1)).toBe(10);
    const noisy = scaled(3) ?? 0;
    expect(noisy).toBeGreaterThan(10);
    expect(noisy % 2).toBe(0);
    expect(scaled(4)).toBeGreaterThan(noisy);
    expect(scaled(4)).toBeLessThanOrEqual(MOST_ROUNDS);
  });

  it("come from a model that holds on each run that it did not read", () => {
    const reads = NOISE_RUNS.flatMap(({ cpu, rounds, widths }) => Object.entries(widths).map(([gate, spread]) => ({ gate, cpu, rounds, spread })));
    expect(reads.length).toBeGreaterThan(70);
    expect(noiseModelCheck(reads).covers).toBe(true);
    // Each name of the record is a case of the bench, so a new name of a case shows here.
    for (const { gate } of reads) expect(NAMES).toContain(gate);
  }, CHECK_TIMEOUT_MS);
});

/** The time of one round of one case in the clock of these tests, in milliseconds. */
const ROUND_MS = 1000;

/** This function starts `timedRounds` with false processes. Each round of a case moves the clock by `ROUND_MS`. */
async function bench(wanted: Record<string, number>, budgetMs = BUDGET_MS, skip?: string): Promise<{ calls: string[]; run: FreshRun; stopped: readonly string[]; ms: number }> {
  let ms = 0;
  const calls: string[] = [];
  const { run, stopped } = await timedRounds({
    cases: ["small", "wide", "wider"],
    rounds: 10,
    budgetMs,
    now: () => ms,
    wanted: (cpu) => {
      expect(cpu).not.toBe("");
      return new Map(Object.entries(wanted));
    },
    run: (cases, rounds, roundOffset) => {
      calls.push(`${cases.join("+")} ${String(rounds)} from ${String(roundOffset)}`);
      ms += cases.length * rounds * ROUND_MS;
      return freshRun({
        base: { id: "hand", command: ["hand"] },
        candidates: [{ id: "vex", command: ["vex"] }],
        cases,
        rounds,
        roundOffset,
        overLimit: "skip",
        start: (command) => Promise.resolve({ code: 0, stdout: JSON.stringify(command.at(-1) === skip ? { skipped: "too slow" } : { ms: 1 }), stderr: "", timedOut: false }),
      });
    },
  });
  return { calls, run, stopped, ms };
}

const roundsOf = (records: readonly PairedTime[] | undefined, id: string): number[] => (records ?? []).filter((record) => record.case === id).map((record) => record.round);

describe("the timed rounds", () => {
  it("add the wanted rounds to a case, with a new number for each round and two equal orders", async () => {
    const { calls, run, stopped } = await bench({ wide: 14, wider: 12 });
    expect(calls).toEqual(["small+wide+wider 10 from 0", "wide+wider 2 from 10", "wide 2 from 12"]);
    expect(stopped).toEqual([]);
    for (const id of ["vex", "hand~aa"]) {
      expect(roundsOf(run.pairs[id], "small")).toEqual(Array.from({ length: 10 }, (_, i) => i));
      expect(roundsOf(run.pairs[id], "wide")).toEqual(Array.from({ length: 14 }, (_, i) => i));
      expect(roundsOf(run.pairs[id], "wider")).toHaveLength(12);
      const first = (run.pairs[id] ?? []).filter((record) => record.case === "wide").map((record) => record.first);
      expect(first.filter((arm) => arm === "a")).toHaveLength(7);
    }
  });

  it("start no step after the limit of the total time, and name the case with too few rounds", async () => {
    // The first read takes 30 s. A step of one case takes 2 s, and its first estimate is 4 s.
    const { calls, stopped, ms, run } = await bench({ wide: 40 }, 41_000);
    expect(ms).toBeLessThanOrEqual(41_000);
    expect(stopped).toEqual(["wide"]);
    expect(calls.length).toBeGreaterThan(1);
    expect(roundsOf(run.pairs["vex"], "wide").length).toBe(10 + STEP_ROUNDS * (calls.length - 1));
    expect((await bench({ wide: 40 }, 31_000)).calls).toHaveLength(1);
  });

  it("add nothing for a case with no wanted rounds, and for a case that a time limit skipped", async () => {
    expect((await bench({})).calls).toHaveLength(1);
    const { calls, stopped } = await bench({ wide: 14 }, BUDGET_MS, "wide");
    expect(calls).toHaveLength(1);
    expect(stopped).toEqual([]);
  });
});
