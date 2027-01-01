/**
 * The cases of the bench of the Vex modules. The entry `ireko/shapes` uses a module of the Vex compiler for the strategy
 * `tree` and for the shape of a linked node. The entry `ireko` uses the hand code. Each case is one call of the two.
 *
 * - `tree` cases: one arrangement of a row of children by the strategy `tree`.
 * - `shape` cases: the shape of one linked node from the shapes of its children.
 * - `layout` cases: the layout of a full tree with 10 children at each node, by the public functions of the two entries.
 * - `pass` cases: the same layout, and only the shapes pass differs. The two arms have the strategy `tree` of ireko. The
 *   decision on the shapes pass in `docs/REVIEW.md` reads these cases.
 *
 * The inputs have no random values, so each arm reads the same input.
 *
 * The cases of 1,111 nodes and `pass-mixed` have the long timing. V8 compiles by the count of calls, and a call of some
 * milliseconds gives few calls in a short warm-up. With a warm-up of 0.7 s, V8 compiled the code of `layout-1111` again in
 * the counted samples. Then the time of one process in 4 changed by more than 10 percent in these samples, and each
 * process gave another time. With the long timing, no process of this case changed by more than 5 percent.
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
  /** The layout of the engine of `ireko` with the shapes pass of the arm. The other passes are the same in the two arms. */
  readonly passLayout: (input: LayoutInput) => Layout;
}

/** The warm-up and the counted samples of one process. */
export interface ModuleTiming {
  /** The warm-up of a process, in milliseconds. V8 compiles the hot code in this time. */
  readonly warmMs: number;
  /** The counted samples of one process. */
  readonly samples: number;
}

/** The timing of a case with a short call. */
export const SHORT_TIMING: ModuleTiming = { warmMs: 700, samples: 25 };
/** The timing of `pass-111` and `pass-11111`. The time of their processes is steady, so they need no longer timing. */
export const PASS_TIMING: ModuleTiming = { warmMs: 2000, samples: 25 };
/** The timing of a full layout with a call of some milliseconds. */
export const LONG_TIMING: ModuleTiming = { warmMs: 3000, samples: 75 };

/** One case of the bench. */
export interface ModuleCase {
  readonly id: string;
  /** The timing of the case. The default is `SHORT_TIMING`. */
  readonly timing?: ModuleTiming;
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

const treeCase = (count: number, shaped: boolean): ModuleCase => ({
  id: `tree-${String(count)}${shaped ? "-shapes" : ""}`,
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

const shapeCase = (count: number): ModuleCase => ({
  id: `shape-${String(count)}`,
  run: ({ shape }) => {
    const parts = range(count, (i): ShapePart => ({ shape: shapeOf(i), x: i * 90, y: 60 }));
    return () => shape({ width: 100, height: 40 }, parts);
  },
});

/** This function gives a full tree of linked nodes with the strategy `tree` and 10 children at each node. */
function fullTree(depth: number, id = "n"): NodeSpec {
  return depth === 0 ? { id } : { id, layout: "tree", children: range(10, (i) => fullTree(depth - 1, `${id}.${String(i)}`)) };
}

const layoutCase = (depth: number, timing = SHORT_TIMING): ModuleCase => ({
  id: `layout-${String((10 ** (depth + 1) - 1) / 9)}`,
  timing,
  run: ({ layout }) => {
    const input: LayoutInput = { root: fullTree(depth) };
    return () => layout(input);
  },
});

/**
 * This function gives a tree with a different count of children and a different box at each node. A node has 1 to 7
 * children. The factors 13 and 5 give the counts, with no random value.
 */
function mixedTree(depth: number, index: number, id = "m"): NodeSpec {
  const node = { id, size: boxOf(index) };
  if (depth === 0) return node;
  return { ...node, layout: "tree", children: range(1 + ((index * 13 + depth * 5) % 7), (i) => mixedTree(depth - 1, index * 3 + i, `${id}.${String(i)}`)) };
}

const passCase = (name: string, make: () => NodeSpec, timing = LONG_TIMING): ModuleCase => ({
  id: `pass-${name}`,
  timing,
  run: ({ passLayout }) => {
    const input: LayoutInput = { root: make() };
    return () => passLayout(input);
  },
});

/** The cases of the bench: small rows, long rows with and without shapes, shapes of a node, full layouts, and the shapes pass alone. */
export const MODULE_CASES: readonly ModuleCase[] = [
  treeCase(3, true),
  treeCase(12, false),
  treeCase(12, true),
  treeCase(200, false),
  treeCase(200, true),
  treeCase(1000, false),
  shapeCase(3),
  shapeCase(12),
  shapeCase(200),
  layoutCase(2),
  layoutCase(3, LONG_TIMING),
  passCase("111", () => fullTree(2), PASS_TIMING),
  passCase("1111", () => fullTree(3)),
  passCase("11111", () => fullTree(4), PASS_TIMING),
  passCase("mixed", () => mixedTree(5, 1)),
];

/** This function gives the case with the id `id`. An id that is not in `MODULE_CASES` is an error. */
export function moduleCaseOf(id: string): ModuleCase {
  const found = MODULE_CASES.find((entry) => entry.id === id);
  if (found === undefined) throw new RangeError(`There is no case ${id}. The cases are: ${MODULE_CASES.map((entry) => entry.id).join(", ")}.`);
  return found;
}
