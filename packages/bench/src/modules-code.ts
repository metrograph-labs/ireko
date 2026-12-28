/**
 * The code of each arm of the bench of the Vex modules. The strategy and the shape code of an arm are internal files of
 * `packages/ireko`, because the package has no entry for them. Each arm loads the files of its own cases.
 * The two arms also load the engine of `ireko` for the cases of the shapes pass alone.
 *
 * @packageDocumentation
 */

import { createEngine, type LinkedShape, type Strategy, type TreeOptions } from "ireko";
import type { ModuleArm, ModuleCode } from "./modules.ts";

const CORE = new URL("../../ireko/src/core/", import.meta.url);

/** This function reads one export of an internal file of ireko. A file with no such export is an error. */
async function exportOf(file: string, name: string): Promise<unknown> {
  const all: unknown = await import(new URL(file, CORE).href);
  const value: unknown = typeof all === "object" && all !== null ? Reflect.get(all, name) : undefined;
  if (value === undefined) throw new TypeError(`The file ${file} of ireko has no export ${name}.`);
  return value;
}

/** This function makes the engine of `ireko` with the shapes pass `shape`. So only the shapes pass differs between two arms. */
export function passCode(shape: LinkedShape): Pick<ModuleCode, "passLayout"> {
  const engine = createEngine({ linkedShape: shape });
  return { passLayout: (input) => engine.layout(input) };
}

/** This function loads the code of an arm. */
export async function codeOf(arm: ModuleArm): Promise<ModuleCode> {
  const hand = arm === "hand";
  const [tree, linkedShape, entry] = await Promise.all([
    hand ? exportOf("strategies/tree.ts", "tree") : exportOf("strategies/tree-vex.ts", "vexTree"),
    hand ? exportOf("engine/shape.ts", "handLinkedShape") : exportOf("engine/shape-vex.ts", "vexLinkedShape"),
    hand ? import("ireko") : import("ireko/shapes"),
  ]);
  const shape = linkedShape as LinkedShape;
  return { tree: tree as Strategy<TreeOptions>, shape, layout: entry.layout, ...passCode(shape) };
}
