/**
 * The strategy `tree` with a module of the Vex compiler (`tree.generated.ts`). The module comes from the program
 * `TREE_PROGRAM` of metrograph-labs/vex at the commit that the job `bytes` of `ci.yml` pins. The entry `ireko/shapes`
 * uses this strategy, and the entry `ireko` does not import it.
 */
import { defineStrategy, type Band, type MeasuredChild, type Strategy } from "../strategy.ts";
import { DIRECTION } from "./side.ts";
import { treeOf } from "./tree.generated.ts";
import { treeDeclaration, type TreeOptions } from "./tree-options.ts";

/** The input of one child: its size, its extent and its shape. A child without a shape has two empty lists. */
interface TreeRecord {
  readonly i: number;
  readonly bw: number;
  readonly bh: number;
  readonly ex: number;
  readonly ey: number;
  readonly ew: number;
  readonly eh: number;
  readonly shaped: boolean;
  readonly rows: readonly Band[];
  readonly cols: readonly Band[];
}

/** The variables of a run: the options of the strategy, the mode, the gap and the size of the node. */
interface TreeVars extends TreeOptions {
  readonly mode: string;
  readonly gap: number;
  readonly selfW: number;
  readonly selfH: number;
}

/** The function of the module. It gives the offset of each child, or the error of Vex. */
const run: (records: readonly TreeRecord[], vars: TreeVars) => readonly ({ readonly x: number; readonly y: number } | { readonly vexError: true })[] = treeOf;

const NONE: readonly Band[] = [];

/** The offset for an error of Vex. The check of the engine then uses the grid, as for the code of ireko. */
const NOT_FINITE = { x: Number.NaN, y: Number.NaN };

/** This function gives the record of one child for the module. */
function treeRecord({ box, extent: e, shape }: MeasuredChild, i: number): TreeRecord {
  return { i, bw: box.width, bh: box.height, ex: e.x, ey: e.y, ew: e.width, eh: e.height, shaped: shape !== undefined, rows: shape?.rows ?? NONE, cols: shape?.columns ?? NONE };
}

/** The strategy `tree`, with the offsets from the module of Vex. */
export const vexTree: Strategy<TreeOptions> = defineStrategy<TreeOptions>({
  ...treeDeclaration,
  arrange({ mode, self, children, options, gap }) {
    const values = run(children.map(treeRecord), { ...options, mode, gap, selfW: self.width, selfH: self.height });
    const offsets = values.map((v) => ("vexError" in v ? NOT_FINITE : v));
    return mode === "nested" ? { offsets } : { offsets, direction: DIRECTION[options.side] };
  },
});
