/**
 * The bytes that the shapes module of Vex adds to the entry `ireko`: `node scripts/shapes-size.ts` prints them.
 *
 * The script copies the source of the package to a temporary folder in the package, so the build is the same as the build for npm. There, the default engine gets the shapes module, and
 * the hand code of the bands goes: the strategy `tree` joins its bands with the module too. So the read is the smallest
 * growth that the switch can have with the module as it is printed. `size-limit` measures the two sources in the same way.
 *
 * The decision on the shapes pass in `docs/REVIEW.md` reads this growth. The room is the limit of the entry in
 * `.size-limit.json`, less the size with the hand code.
 */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "tsdown";
import config from "../tsdown.config.ts";

/** The name of the entry in `.size-limit.json`. */
export const ENTRY = "ireko: layout";

/** The read of the growth, in bytes of the minified code with gzip. */
export interface ShapesSize {
  readonly hand: number;
  readonly module: number;
  readonly growth: number;
  readonly limit: number;
  /** The bytes that the entry can grow before it passes its limit. */
  readonly room: number;
}

/** One change of a source file: each text must be in the file one time. */
export interface Change {
  readonly file: string;
  /** The text to replace, or the first and the last text of a part. The part ends before the last text. */
  readonly from: string | readonly [first: string, end: string];
  readonly to: string;
}

/** The changes that put the shapes module on the path of the entry `ireko`. */
export const SWITCH: readonly Change[] = [
  { file: "core/engine.ts", from: `import { handLinkedShape } from "./engine/shape.ts";`, to: `import { vexLinkedShape as handLinkedShape } from "./engine/shape-vex.ts";` },
  { file: "core/strategies/tree.ts", from: `import { mergeBands } from "../engine/shape.ts";`, to: `import { mergeBands } from "../engine/shape-vex.ts";` },
  { file: "core/engine/shape.ts", from: ["/** This function gives the shape of a linked node:", "/** This function gives the shape of one box"], to: "" },
  { file: "core/engine/shape.ts", from: ["/** This function joins shapes into one shape", "\0"], to: "" },
  {
    file: "core/engine/shape-vex.ts",
    from: "\0",
    // A box with no size has no band, so the module joins only the bands of the one child.
    to: `
/** This function merges bands with the module. */
export function mergeBands(bands: readonly Band[], limit: number): readonly Band[] {
  const value = at(nodeShape([{ ox: 0, oy: 0, rows: bands, cols: [] }], { w: 0, h: 0, limit }), 0);
  if ("vexError" in value) throw new RangeError("ireko: the bands are not finite.");
  return value[0];
}
`,
  },
  { file: "core/engine/shape-vex.ts", from: `import type { Shape } from "../strategy.ts";`, to: `import type { Band, Shape } from "../strategy.ts";` },
  { file: "core/strategies/tree.ts", from: "let packed: Band[] = [];", to: "let packed: readonly Band[] = [];" },
];

/** This function makes the change `change` in the text of a file. The NUL character is the end of the file. */
export function changed(text: string, { file, from, to }: Change): string {
  const whole = `${text}\0`;
  const [first, end] = typeof from === "string" ? [from, undefined] : from;
  if (whole.split(first).length !== 2) throw new Error(`The file ${file} does not have this text one time: ${JSON.stringify(first)}`);
  const start = whole.indexOf(first);
  const stop = end === undefined ? start + first.length : whole.indexOf(end, start);
  if (stop < 0) throw new Error(`The file ${file} does not have the end ${JSON.stringify(end)} after ${JSON.stringify(first)}.`);
  return `${whole.slice(0, start)}${to}${whole.slice(stop)}`.replace("\0", "");
}

/** This function writes the source of the package to the folder `folder`, with the changes `changes`. */
export function writeSource(folder: string, changes: readonly Change[]): void {
  cpSync(resolve(import.meta.dirname, "../src"), folder, { recursive: true, filter: (path) => !/\.(test|bench)\.tsx?$/.test(path) });
  for (const change of changes) {
    const file = join(folder, change.file);
    writeFileSync(file, changed(readFileSync(file, "utf8"), change));
  }
}

/** This function gives each entry point of the build with its file in the folder. All of them make the chunks of the npm build. */
const entriesOf = (folder: string): Record<string, string> => Object.fromEntries(Object.entries(config.entry as Record<string, string>).map(([name, file]) => [name, join(folder, relative("src", file))]));

/** This function builds the source folder as the package builds, and gives the size of `{ layout }` as `size-limit` reads it. */
export async function sizeOf(folder: string): Promise<number> {
  const dist = `${folder}-dist`;
  await build({ ...config, config: false, entry: entriesOf(folder), outDir: dist, dts: false, sourcemap: false, logLevel: "error" });
  const [{ default: measure }, { default: plugins }] = (await Promise.all([import("size-limit"), import("@size-limit/preset-small-lib")])) as unknown as [
    { default: (plugins: unknown, config: unknown) => Promise<readonly { readonly size?: number }[]> },
    { default: unknown },
  ];
  const file = join(dist, "index.js");
  const [read] = await measure([plugins], { checks: [{ files: [file], import: { [file]: "{ layout }" }, gzip: true }] });
  if (read?.size === undefined) throw new Error("size-limit gave no size.");
  return read.size;
}

/** This function gives the limit of the entry `ENTRY` in bytes, from the text of `.size-limit.json`. */
export function limitOf(limits: string): number {
  const entries = JSON.parse(limits) as readonly { readonly name: string; readonly limit: string }[];
  const limit = /^([\d.]+) kB$/.exec(entries.find((entry) => entry.name === ENTRY)?.limit ?? "")?.[1];
  if (limit === undefined) throw new Error(`.size-limit.json has no limit in kB for ${ENTRY}.`);
  return Math.round(Number(limit) * 1000);
}

/** This function measures the entry with the hand code and with the shapes module. */
export async function shapesSize(limits: string = readFileSync(resolve(import.meta.dirname, "../.size-limit.json"), "utf8")): Promise<ShapesSize> {
  const folder = mkdtempSync(resolve(import.meta.dirname, "../.shapes-size-"));
  try {
    writeSource(join(folder, "hand"), []);
    writeSource(join(folder, "module"), SWITCH);
    const hand = await sizeOf(join(folder, "hand"));
    const module = await sizeOf(join(folder, "module"));
    const limit = limitOf(limits);
    return { hand, module, growth: module - hand, limit, room: limit - hand };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(await shapesSize()));
