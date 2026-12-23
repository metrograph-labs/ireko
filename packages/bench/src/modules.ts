/**
 * The cases of the bench of the Vex modules. The entry `ireko/shapes` uses a module of the Vex compiler for the strategy
 * `tree` and for the shape of a linked node. The entry `ireko` uses the hand code. Each case is one call of the two.
 *
 * - `tree` cases: one arrangement of a row of children by the strategy `tree`.
 * - `shape` cases: the shape of one linked node from the shapes of its children.
 * - `layout` cases: the layout of a full tree with 10 children at each node, by the public functions of the two entries.
 *
 * The inputs have no random values, so each arm reads the same input.
 *
 * A case with a call of approximately 0.2 ms or more has the long timing. V8 compiles by the count of calls, and a long call
 * gives few calls in a short warm-up. The case `layout-1111` had 110 calls in 700 ms. Then V8 compiled its code again in the
 * counted samples, and each process gave another time.
 *
 * A case with a short call has the short timing and more rounds. On some computers of CI, a core has two speeds with a
 * distance of approximately 14 percent. It changes between them at any time, also in one process. More samples of one
 * process do not remove this noise, but more processes do.
 *
 * The case `tree-200-shapes` has the many timing: a longer warm-up and also more rounds. On an AMD EPYC 9V45, approximately
 * one of 3 processes of its hand code is slow from the first sample to the last sample. The cause is not known. With 30
 * rounds, the noise of this case is still above the cap on that processor.
 *
 * @packageDocumentation
 */

import type { ArrangeInput, Band, Layout, LayoutInput, LinkedShape, MeasuredChild, NodeSpec, Shape, ShapePart, Strategy, TreeOptions } from "ireko";

/** The arms of the bench: the hand code of ireko and the modules of Vex. */
export const MODULE_ARMS = ["hand", "vex"] as const;

/** The id of an arm. */
export type ModuleArm = (typeof MODULE_ARMS)[number];

/** The code of one arm. */
export interface ModuleCode {
  readonly tree: Strategy<TreeOptions>;
  readonly shape: LinkedShape;
  readonly layout: (input: LayoutInput) => Layout;
}

/** The warm-up and the counted samples of one process, and the rounds of the case. */
export interface ModuleTiming {
  /** The warm-up of a process, in milliseconds. V8 compiles the hot code in this time. */
  readonly warmMs: number;
  /** The counted samples of one process. */
  readonly samples: number;
  /** The factor of the rounds: the case has this number of rounds for each round of the bench. */
  readonly repeats: number;
}

/** The timing of a case with a short call. */
export const SHORT_TIMING: ModuleTiming = { warmMs: 300, samples: 25, repeats: 3 };
/** The timing of a case with a long call whose time is different from process to process. */
export const MANY_TIMING: ModuleTiming = { warmMs: 1500, samples: 25, repeats: 3 };
/** The timing of a case with a call of approximately 0.2 ms or more. */
export const LONG_TIMING: ModuleTiming = { warmMs: 3000, samples: 75, repeats: 1 };

/** One case of the bench. */
export interface ModuleCase {
  readonly id: string;
  readonly timing: ModuleTiming;
  /** This function makes the input of the case and gives the function that the bench times. */
  readonly run: (code: ModuleCode) => () => unknown;
}

/** The count of the bands of a child with a shape, on each axis. */
const BANDS = 6;

/** The gap between two children of a `tree` case. */
const GAP = 10;

/** This function gives the box of child `i`. The factors 37 and 17 give many sizes. */
const boxOf = (i: number): { readonly width: number; readonly height: number } => ({ width: 40 + ((i * 37) % 80), height: 20 + ((i * 17) % 40) });

const range = <T>(count: number, make: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));

/** This function gives the shape of child `i`: rows and columns that go out of its box. */
function shapeOf(i: number): Shape {
  const { width, height } = boxOf(i);
  const rows = range(BANDS, (k): Band => ({ from: k * 30, to: k * 30 + 20, min: -k * 7 * ((i % 3) + 1), max: width + k * 9 * ((i % 4) + 1) }));
  const columns = range(BANDS, (k): Band => ({ from: k * 20, to: k * 20 + 20, min: 0, max: height + k * 5 }));
  return { rows, columns };
}

/** This function gives child `i` of a `tree` case. */
function childOf(i: number, shaped: boolean): MeasuredChild {
  const box = boxOf(i);
  const child: MeasuredChild = { id: `c${String(i)}`, box, extent: { x: 0, y: 0, ...box }, mode: "linked" };
  return shaped ? { ...child, extent: { x: -35 * ((i % 3) + 1), y: 0, width: box.width + 100, height: 170 }, shape: shapeOf(i) } : child;
}

const treeCase = (count: number, shaped: boolean, timing = SHORT_TIMING): ModuleCase => ({
  id: `tree-${String(count)}${shaped ? "-shapes" : ""}`,
  timing,
  run: ({ tree }) => {
    const input: ArrangeInput<TreeOptions> = {
      id: "p",
      mode: "linked",
      self: { width: 100, height: 40 },
      children: range(count, (i) => childOf(i, shaped)),
      options: { side: "bottom", distance: 0, align: "center" },
      gap: GAP,
      depth: 0,
    };
    return () => tree.arrange(input);
  },
});

const shapeCase = (count: number, timing = SHORT_TIMING): ModuleCase => ({
  id: `shape-${String(count)}`,
  timing,
  run: ({ shape }) => {
    const parts = range(count, (i): ShapePart => ({ shape: shapeOf(i), x: i * 90, y: 60 }));
    return () => shape({ width: 100, height: 40 }, parts);
  },
});

/** This function gives a full tree of linked nodes with the strategy `tree` and 10 children at each node. */
function fullTree(depth: number, id = "n"): NodeSpec {
  return depth === 0 ? { id } : { id, layout: "tree", children: range(10, (i) => fullTree(depth - 1, `${id}.${String(i)}`)) };
}

const layoutCase = (depth: number): ModuleCase => ({
  id: `layout-${String((10 ** (depth + 1) - 1) / 9)}`,
  timing: LONG_TIMING,
  run: ({ layout }) => {
    const input: LayoutInput = { root: fullTree(depth) };
    return () => layout(input);
  },
});

/** The cases of the bench: small rows, long rows with and without shapes, shapes of a node, and full layouts. */
export const MODULE_CASES: readonly ModuleCase[] = [
  treeCase(3, true),
  treeCase(12, false),
  treeCase(12, true),
  treeCase(200, false, LONG_TIMING),
  treeCase(200, true, MANY_TIMING),
  treeCase(1000, false, LONG_TIMING),
  shapeCase(3),
  shapeCase(12),
  shapeCase(200, LONG_TIMING),
  layoutCase(2),
  layoutCase(3),
];

/** This function gives the case with the id `id`. An id that is not in `MODULE_CASES` is an error. */
export function moduleCaseOf(id: string): ModuleCase {
  const found = MODULE_CASES.find((entry) => entry.id === id);
  if (found === undefined) throw new RangeError(`There is no case ${id}. The cases are: ${MODULE_CASES.map((entry) => entry.id).join(", ")}.`);
  return found;
}

/** The cases of one count of rounds. */
export interface RoundGroup {
  readonly cases: readonly string[];
  readonly rounds: number;
}

/** This function puts the cases `ids` in groups with the same count of rounds: `rounds` times the factor of each case. */
export function roundGroups(ids: readonly string[], rounds: number): readonly RoundGroup[] {
  const factors = [...new Set(ids.map((id) => moduleCaseOf(id).timing.repeats))];
  return factors.map((factor) => ({ cases: ids.filter((id) => moduleCaseOf(id).timing.repeats === factor), rounds: rounds * factor }));
}
