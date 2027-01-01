/**
 * The noise of the bench of the Vex modules in earlier runs of `bench-modules.yml` on GitHub Actions. `modules-rounds.ts`
 * reads it, and it computes the rounds of the cases of 1,111 nodes from it.
 *
 * The width of a case is the distance from its ratio to its bound, on a log scale: `log(bound / ratio)`. The file
 * `report.json` of a run has it for each case. To add a run, copy its widths into a new row.
 * A case with a different count of rounds goes in a row of its own.
 *
 * A width is the noise of a case with the timing of its run. When the timing of a case changes, remove its old widths. The
 * cases with `LONG_TIMING` have only the widths of runs with this timing. `pass-1111` and `pass-mixed` have no such run yet,
 * so the model estimates `pass-1111` from the other cases. Add the widths of the next runs.
 *
 * @packageDocumentation
 */

/** The widths of the cases of one run. */
export interface NoiseRun {
  /** The number of the run on GitHub Actions. */
  readonly run: string;
  /** The model of the processor, as the file `env.json` of the run gives it. */
  readonly cpu: string;
  /** The rounds of each case in `widths`. */
  readonly rounds: number;
  readonly widths: Readonly<Record<string, number>>;
}

/** The runs of 2026-12, each one with 10 rounds. The first one has one case with the timing of today. */
export const NOISE_RUNS: readonly NoiseRun[] = [
  {
    run: "51371506838",
    cpu: "AMD EPYC 9V74 80-Core Processor",
    rounds: 10,
    widths: { "layout-1111": 0.0218 },
  },
  {
    run: "52290015390",
    cpu: "AMD EPYC 9V74 80-Core Processor",
    rounds: 10,
    widths: { "tree-3-shapes": 0.0471, "tree-12": 0.03, "tree-12-shapes": 0.0584, "tree-200": 0.054, "tree-200-shapes": 0.0673, "tree-1000": 0.0444, "shape-3": 0.0293, "shape-12": 0.0429, "shape-200": 0.0178, "layout-111": 0.0553 },
  },
  {
    run: "52296448169",
    cpu: "AMD EPYC 9V74 80-Core Processor",
    rounds: 10,
    widths: { "tree-3-shapes": 0.0538, "tree-12": 0.0326, "tree-12-shapes": 0.0875, "tree-200": 0.0897, "tree-200-shapes": 0.0724, "tree-1000": 0.0967, "shape-3": 0.0212, "shape-12": 0.0815, "shape-200": 0.0296, "layout-111": 0.0329 },
  },
  {
    run: "52325745482",
    cpu: "AMD EPYC 7763 64-Core Processor",
    rounds: 10,
    widths: { "tree-3-shapes": 0.0385, "tree-12": 0.062, "tree-12-shapes": 0.0542, "tree-200": 0.0399, "tree-200-shapes": 0.0247, "tree-1000": 0.115, "shape-3": 0.037, "shape-12": 0.0229, "shape-200": 0.0396, "layout-111": 0.0336, "pass-111": 0.028, "pass-11111": 0.0582 },
  },
  {
    run: "52330080663",
    cpu: "Intel(R) Xeon(R) Platinum 8370C CPU @ 2.80GHz",
    rounds: 10,
    widths: { "tree-3-shapes": 0.0779, "tree-12": 0.111, "tree-12-shapes": 0.0312, "tree-200": 0.0179, "tree-200-shapes": 0.0277, "tree-1000": 0.157, "shape-3": 0.0498, "shape-12": 0.0716, "shape-200": 0.0257, "layout-111": 0.0308, "pass-111": 0.0295, "pass-11111": 0.0677 },
  },
  {
    run: "52336098125",
    cpu: "AMD EPYC 9V74 80-Core Processor",
    rounds: 10,
    widths: { "tree-3-shapes": 0.0633, "tree-12": 0.0397, "tree-12-shapes": 0.075, "tree-200": 0.0645, "tree-200-shapes": 0.0792, "tree-1000": 0.068, "shape-3": 0.031, "shape-12": 0.0472, "shape-200": 0.026, "layout-111": 0.0254, "pass-111": 0.0365, "pass-11111": 0.0596 },
  },
  {
    run: "52462466807",
    cpu: "AMD EPYC 9V74 80-Core Processor",
    rounds: 10,
    widths: { "tree-3-shapes": 0.027, "tree-12": 0.0639, "tree-12-shapes": 0.0861, "tree-200": 0.0809, "tree-200-shapes": 0.0596, "tree-1000": 0.123, "shape-3": 0.0204, "shape-12": 0.0703, "shape-200": 0.0377, "layout-111": 0.0167, "pass-111": 0.0361, "pass-11111": 0.0641 },
  },
  {
    run: "52462656986",
    cpu: "Intel(R) Xeon(R) 6975P-C",
    rounds: 10,
    widths: { "tree-3-shapes": 0.0279, "tree-12": 0.0179, "tree-12-shapes": 0.0169, "tree-200": 0.0356, "tree-200-shapes": 0.0365, "tree-1000": 0.116, "shape-3": 0.0212, "shape-12": 0.0123, "shape-200": 0.0518, "layout-111": 0.0289, "pass-111": 0.028, "pass-11111": 0.0706 },
  },
];
