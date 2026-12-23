/**
 * ireko/shapes: the layout of `ireko`, with the shapes of linked nodes and the strategy `tree` from modules of the Vex
 * compiler.
 *
 * ```ts
 * import { layout } from "ireko/shapes";
 *
 * const result = layout({ root: { id: "root", layout: "tree", children: [{ id: "a" }, { id: "b" }] } });
 * ```
 *
 * This entry gives the same layout as `ireko`, to the bit. Only the code of the shapes and of the strategy `tree` is
 * different. The entry does not carry the code of ireko for these two parts.
 *
 * @packageDocumentation
 */
import { avoid } from "../core/avoid.ts";
import { makeEngine } from "../core/engine/make.ts";
import { vexLinkedShape } from "../core/engine/shape-vex.ts";
import type { Layout, LayoutInput, LayoutOptions } from "../core/model.ts";
import { orthogonal, straight } from "../core/routers.ts";
import { columns } from "../core/strategies/columns.ts";
import { grid } from "../core/strategies/grid.ts";
import { layers } from "../core/strategies/layers.ts";
import { radial } from "../core/strategies/radial.ts";
import { vexTree } from "../core/strategies/tree-vex.ts";

const engine = makeEngine({ strategies: [grid, radial, vexTree, layers, columns], routers: [straight, orthogonal, avoid], linkedShape: vexLinkedShape });

/** This function gives the layout of `input`, as `layout` of `ireko` does. */
export function layout(input: LayoutInput, options?: LayoutOptions): Layout {
  return engine.layout(input, options);
}
