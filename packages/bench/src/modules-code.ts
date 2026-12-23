/**
 * The code of each arm of the bench of the Vex modules. The strategy and the shape code of an arm are internal files of
 * `packages/ireko`, because the package has no entry for them. Each arm loads only its own files.
 *
 * @packageDocumentation
 */

import type { LinkedShape, Strategy, TreeOptions } from "ireko";
import type { ModuleArm, ModuleCode } from "./modules.ts";

const CORE = new URL("../../ireko/src/core/", import.meta.url);

/** This function reads one export of an internal file of ireko. A file with no such export is an error. */
async function exportOf(file: string, name: string): Promise<unknown> {
  const all: unknown = await import(new URL(file, CORE).href);
  const value: unknown = typeof all === "object" && all !== null ? Reflect.get(all, name) : undefined;
  if (value === undefined) throw new TypeError(`The file ${file} of ireko has no export ${name}.`);
  return value;
}

/** This function loads the code of an arm. */
export async function codeOf(arm: ModuleArm): Promise<ModuleCode> {
  const hand = arm === "hand";
  const [tree, shape, entry] = await Promise.all([
    hand ? exportOf("strategies/tree.ts", "tree") : exportOf("strategies/tree-vex.ts", "vexTree"),
    hand ? exportOf("engine/shape.ts", "handLinkedShape") : exportOf("engine/shape-vex.ts", "vexLinkedShape"),
    hand ? import("ireko") : import("ireko/shapes"),
  ]);
  return { tree: tree as Strategy<TreeOptions>, shape: shape as LinkedShape, layout: entry.layout };
}
