/**
 * The units of the engine and the code that each one has: a module of the Vex compiler, or the hand code.
 * `node scripts/vex-units.ts` prints the table.
 *
 * A unit is one step of a layout: a strategy, a router or a pass. A unit is on a module when an entry of the package
 * imports the module `<unit>.generated` in its static imports. The script reads the source, so the table cannot say more
 * than the code. `notes/vex-units.md` gives the reason of each unit that is not on a module.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

/** The units of the engine, with the file of each one. */
export const UNITS = {
  measure: "core/engine/measure.ts",
  shape: "core/engine/shape.ts",
  place: "core/engine/place.ts",
  grid: "core/strategies/grid.ts",
  radial: "core/strategies/radial.ts",
  tree: "core/strategies/tree.ts",
  layers: "core/strategies/layers.ts",
  force: "core/strategies/force.ts",
  side: "core/strategies/side.ts",
  straight: "core/routers.ts",
  orthogonal: "core/routers.ts",
  avoid: "core/avoid.ts",
  route: "core/engine/route.ts",
  audit: "core/engine/audit.ts",
  normalize: "core/engine/normalize.ts",
  relax: "core/relax.ts",
  text: "core/text.ts",
} as const;

/** The name of a unit. */
export type Unit = keyof typeof UNITS;

/** The names of the units, in the order of the table. */
export const UNIT_NAMES = Object.keys(UNITS) as readonly Unit[];

/** The code of a unit: a module in the entry `ireko`, a module in the entry `ireko/shapes` only, or the hand code. */
export type UnitCode = "ireko" | "ireko/shapes" | "hand";

/** The folder of the source of the package. */
export const SOURCE = resolve(import.meta.dirname, "../src");

/** This function gives each file that the entry imports, with the files that those files import. An import of types is not in it. */
export function importsOf(entry: string, read: (file: string) => string = (file) => readFileSync(file, "utf8")): ReadonlySet<string> {
  const seen = new Set<string>();
  const next = [entry];
  for (let file = next.pop(); file !== undefined; file = next.pop()) {
    if (seen.has(file)) continue;
    seen.add(file);
    for (const [, path = ""] of read(file).matchAll(/^(?:import|export)\s(?!type\s)[^;]*?\bfrom "(\.[^"]+)";/gm)) next.push(resolve(dirname(file), path));
  }
  return seen;
}

/** This function gives the code of each unit, from the files that the two entries import. */
export function unitCodes(main: ReadonlySet<string>, shapes: ReadonlySet<string>): Readonly<Record<Unit, UnitCode>> {
  const has = (files: ReadonlySet<string>, unit: Unit): boolean => [...files].some((file) => new RegExp(`/${unit}\\.generated\\.[jt]s$`).test(file));
  const codeOf = (unit: Unit): UnitCode => (has(main, unit) ? "ireko" : has(shapes, unit) ? "ireko/shapes" : "hand");
  return Object.fromEntries(UNIT_NAMES.map((unit) => [unit, codeOf(unit)])) as Record<Unit, UnitCode>;
}

/** This function reads the code of each unit from the source of the package. */
export function readUnits(): Readonly<Record<Unit, UnitCode>> {
  for (const unit of UNIT_NAMES) if (!existsSync(resolve(SOURCE, UNITS[unit]))) throw new Error(`The unit ${unit} has no file ${UNITS[unit]}.`);
  return unitCodes(importsOf(resolve(SOURCE, "index.ts")), importsOf(resolve(SOURCE, "shapes/index.ts")));
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const codes = readUnits();
  for (const unit of UNIT_NAMES) console.log(`${unit.padEnd(11)} ${codes[unit].padEnd(13)} ${UNITS[unit]}`);
  console.log(`${String(UNIT_NAMES.filter((unit) => codes[unit] === "ireko").length)} of ${String(UNIT_NAMES.length)} units of the entry ireko are on a module.`);
}
