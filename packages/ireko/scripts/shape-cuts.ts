/**
 * The size of the entry `ireko` with the shapes module and five cuts of the prints of Vex.
 * `node scripts/shape-cuts.ts <checkout of Vex>` prints one line for each cut, and each line has the cuts before it.
 *
 * The cuts 1 and 2 are a print option and a shared file. The cuts 3, 4 and 5 edit the print by hand. Thus the script
 * compares the shapes of each edited module with the shapes of the print, and it stops at a difference. The edits know
 * the print of Vex at `0eb5339c`: another print can stop the script. `notes/vex-units.md` has the table.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { array, constantFrom, integer, record, sample } from "fast-check";
import { limitOf, sizeOf, SWITCH, writeSource } from "./shapes-size.ts";

/** The modules of the entry, from the file of `shape` to the file of `radial`. */
const FILES = ["engine/shape", "engine/place", "engine/measure", "strategies/grid", "strategies/radial"] as const;

/** This function replaces the first match of a pattern, and it stops when the text has no match. */
export function replaced(text: string, pattern: RegExp, to: string): string {
  if (!pattern.test(text)) throw new Error(`The print does not have this part: ${String(pattern)}`);
  return text.replace(pattern, () => to);
}

const ROWS = / {2}let c16;\n {2}try \{\n[\s\S]*? {4}c16 = o0;\n {2}\} catch \{\n {4}c16 = E;\n {2}\}\n/;
const COLUMNS = / {2}let c100;\n {2}try \{\n[\s\S]*?c100 = E;\n {2}\}\n/;

/** The changes that make the loop of the rows a loop of the two axes. */
const AXIS: readonly (readonly [RegExp, string])[] = [
  [/LF3/, "LF"],
  [/0, v0, 0, v1/, "0, a, 0, b"],
  [/\["oy"\]/, "[p]"],
  [/\["ox"\]/, "[q]"],
];

/** The cuts 3, 4 and 5 as edits of the print of `shape`. */
export const EDITS: readonly { readonly cut: string; readonly edit: (text: string) => string }[] = [
  {
    cut: "oneLoop",
    edit: (text) => {
      const body = AXIS.reduce((part, [from, to]) => replaced(part, from, to), ROWS.exec(text)?.[0] ?? "");
      const one = replaced(replaced(text, COLUMNS, ""), ROWS, `  const own = (LF, a, b, p, q) => {\n${body}  return c16;\n  };\n`);
      return replaced(replaced(one, /fn82\(c16\)/, `fn82(own(LF3, v0, v1, "oy", "ox"))`), /fn82\(c100\)/, `fn82(own(LF87, v1, v0, "ox", "oy"))`);
    },
  },
  { cut: "oneSort", edit: (text) => replaced(text, /\n {6}const k33 = [\s\S]*?b35 = SKN\(a32, k33\);/, "\n      b35 = a32;") },
  {
    cut: "smallSort",
    edit: (text) =>
      replaced(text, /function SKN\(l, k\) \{[\s\S]*?\n\}\n/, "function SKN(l, k) { const o = l.map((x, i) => i).sort((a, b) => k[a] - k[b] || a - b).map((i) => l[i]); return o; }\n"),
  },
];

/** This function gives the name of a declaration. */
const nameOf = (part: string): string => /^(?:export )?(?:class|const|function) (\w+)/.exec(part)?.[1] ?? "";

/**
 * This function moves each helper that two or more modules have with the same text to one text. A helper is a
 * declaration before the function of the module. A name with two different texts stays in its modules.
 */
export function shareHelpers(modules: readonly string[], from: string): { readonly helpers: string; readonly modules: readonly string[] } {
  const parts = modules.map((text) =>
    text
      .slice(0, text.search(/^export function /m))
      .trimEnd()
      .split(/\n(?=export |const |function |\/\*\*)/)
      .filter((part) => nameOf(part) !== ""),
  );
  const all = parts.flat();
  const shared = [...new Set(all)].filter((part) => all.filter((other) => other === part).length > 1 && all.every((other) => other === part || nameOf(other) !== nameOf(part)));
  return {
    helpers: `${shared.map((part) => (part.startsWith("export ") ? part : `export ${part}`)).join("\n")}\n`,
    modules: modules.map((text, i) => {
      const used = shared.filter((part) => parts[i]?.includes(part));
      const exported = used.filter((part) => part.startsWith("export ")).map(nameOf);
      const rest = used.reduce((left, part) => left.replace(part, () => ""), text);
      return `import { ${used.map(nameOf).join(", ")} } from "${from}";\nexport { ${exported.join(", ")} } from "${from}";\n${rest}`;
    }),
  };
}

/** The function of the shapes module. */
type NodeShape = (records: readonly unknown[], vars: Readonly<Record<string, number>>) => unknown;

const place = integer({ min: -40, max: 40 });
const length = integer({ min: 0, max: 30 });
const bands = array(
  record({ from: place, size: length, min: place, width: length }).map((b) => ({ from: b.from, to: b.from + b.size, min: b.min, max: b.min + b.width })),
  { maxLength: 30 },
);
const INPUTS = record({
  parts: array(record({ ox: place, oy: place, rows: bands, cols: bands }), { maxLength: 4 }),
  vars: record({ w: length, h: length, limit: constantFrom(4, 64) }),
});

/** This function compares two modules on the same 500 inputs, and it stops at a difference. */
export function sameShapes(print: NodeShape, edited: NodeShape): void {
  for (const { parts, vars } of sample(INPUTS, { seed: 1, numRuns: 500 })) {
    const input = JSON.stringify({ parts, vars });
    if (JSON.stringify(print(parts, vars)) !== JSON.stringify(edited(parts, vars))) throw new Error(`The edited module gives another shape for ${input}.`);
  }
}

/** This function imports a file by its path. */
const load = async (file: string): Promise<Readonly<Record<string, unknown>>> => (await import(pathToFileURL(file).href)) as Readonly<Record<string, unknown>>;

/** This function prints `shape`, and `place` and `measure` without input checks, from the source of a checkout of Vex. */
async function printsOf(vex: string): Promise<Readonly<Record<"shape" | "place" | "measure", string>>> {
  const pilot = (name: string): Promise<Readonly<Record<string, unknown>>> => load(resolve(vex, `packages/pilots/src/${name}.ts`));
  const compiler = await load(resolve(vex, "packages/compiler/src/module-entry.ts"));
  const emit = compiler["emitSheetModule"] as (columns: unknown, options: object) => { readonly ok: boolean; readonly source: string; readonly reason: string };
  const trusted = async (unit: string): Promise<string> => {
    const from = await pilot(`ireko-${unit}`);
    const part = (name: string): unknown => from[`${unit.toUpperCase()}_${name}`];
    const options = { domains: part("DOMAINS"), schema: part("SCHEMA"), kinds: part("KINDS"), space: "tree", name: `${unit}Of`, faults: "value", fuse: true, input: "trust" };
    const print = emit(part("COLUMNS"), options);
    if (!print.ok) throw new Error(print.reason);
    return print.source;
  };
  const source = (await pilot("ireko-modules"))["irekoSource"] as (unit: string, faults: string) => string;
  return { shape: source("shape", "value"), place: await trusted("place"), measure: await trusted("measure") };
}

/** The size of the entry after one cut, and its bytes over the limit. */
export interface CutRead {
  readonly cut: string;
  readonly size: number;
  readonly over: number;
}

/** This function measures the entry with the shapes module, and then with each cut added. */
export async function shapeCuts(vex: string): Promise<readonly CutRead[]> {
  const prints = await printsOf(vex);
  const limit = limitOf(readFileSync(resolve(import.meta.dirname, "../.size-limit.json"), "utf8"));
  const root = mkdtempSync(resolve(import.meta.dirname, "../.shapes-size-"));
  const shapeOf = async (name: string, text: string): Promise<NodeShape> => {
    const file = join(root, "modules", `${name}.mjs`);
    writeFileSync(file, text);
    return (await load(file))["nodeShape"] as NodeShape;
  };
  const measured = async (cut: string, shape: string, trust: boolean, share: boolean): Promise<CutRead> => {
    const folder = join(root, cut);
    writeSource(folder, SWITCH);
    const files = FILES.map((file) => join(folder, "core", `${file}.generated.js`));
    const kept = files.map((file) => readFileSync(file, "utf8"));
    const texts = [shape, ...(trust ? [prints.place, prints.measure] : kept.slice(1, 3)), ...kept.slice(3)];
    const shared = shareHelpers(texts, "../vex-helpers.js");
    if (share) writeFileSync(join(folder, "core/vex-helpers.js"), shared.helpers);
    for (const [i, text] of (share ? shared.modules : texts).entries()) writeFileSync(files[i] ?? "", text);
    const size = await sizeOf(folder);
    return { cut, size, over: size - limit };
  };
  try {
    mkdirSync(join(root, "modules"));
    const print = await shapeOf("print", prints.shape);
    const reads = [await measured("none", prints.shape, false, false), await measured("trust", prints.shape, true, false), await measured("sharedHelpers", prints.shape, true, true)];
    let shape = prints.shape;
    for (const { cut, edit } of EDITS) {
      shape = edit(shape);
      sameShapes(print, await shapeOf(cut, shape));
      reads.push(await measured(cut, shape, true, true));
    }
    return reads;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const vex = process.argv[2];
  if (vex === undefined) throw new Error("Give the path of a checkout of Vex, with its packages installed.");
  for (const { cut, size, over } of await shapeCuts(vex)) console.log(`${cut.padEnd(14)} ${String(size)} B, ${String(over)} B over the limit`);
}
