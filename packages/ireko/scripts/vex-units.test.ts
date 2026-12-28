/** The units of the engine that are on a module of the Vex compiler. The count of the entry `ireko` can go up, not down. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { importsOf, readUnits, UNIT_NAMES, type UnitCode, unitCodes } from "./vex-units.ts";

const at = (code: UnitCode): string[] => {
  const codes = readUnits();
  return UNIT_NAMES.filter((unit) => codes[unit] === code);
};

// A mutation run (IREKO_FAST=1) copies only this package, so the notes of the repository are not there.
const MUTATION = process.env["IREKO_FAST"] === "1";

describe.skipIf(MUTATION)("the units of the engine on modules", () => {
  it("keeps the 4 units of the entry ireko and the 2 units of the entry ireko/shapes on their modules", () => {
    expect(UNIT_NAMES).toHaveLength(17);
    expect(at("ireko")).toEqual(["measure", "place", "grid", "radial"]);
    expect(at("ireko/shapes")).toEqual(["shape", "tree"]);
  });

  it("has a row in the notes for each unit, with the code that the source has", () => {
    const notes = readFileSync(resolve(import.meta.dirname, "../../../notes/vex-units.md"), "utf8");
    const rows = [...notes.matchAll(/^\| `(\w+)` \| `(ireko|ireko\/shapes|hand)` \|/gm)].map(([, unit, code]) => [unit, code]);
    expect(Object.fromEntries(rows)).toEqual(readUnits());
  });

  it("reads the static imports and no import of a type", () => {
    const files: Readonly<Record<string, string>> = {
      "/a.ts": `import type { X } from "./types.ts";\nimport {\n  one,\n} from "./one.ts";\nexport * from "./grid.generated.js";`,
      "/one.ts": `// from "./no.ts"\nimport { a } from "./a.ts";`,
      "/grid.generated.js": "export const grid = 1;",
    };
    const seen = importsOf("/a.ts", (file) => files[file] ?? "");
    expect([...seen].toSorted()).toEqual(["/a.ts", "/grid.generated.js", "/one.ts"]);
    const codes = unitCodes(new Set(), seen);
    expect(codes.grid).toBe("ireko/shapes");
    expect(codes.radial).toBe("hand");
  });
});
