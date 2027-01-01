/**
 * The golden files with the modules of the Vex compiler: the measure, shapes and place passes and the strategy `tree`.
 * The test reads the files that `ireko` writes, and it writes none, so an update of the snapshots cannot hide a change.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { measureOf } from "../core/engine/measure.generated.js";
import { placeOf } from "../core/engine/place.generated.js";
import { nodeShape } from "../core/engine/shape.generated.js";
import { treeOf } from "../core/strategies/tree.generated.ts";
import { examples } from "../examples/index.ts";
import { toSVG } from "../svg/index.ts";
import { goldenJson } from "../test/golden.ts";
import { layout } from "./index.ts";

// The spies count the calls of the modules and keep their code.
vi.mock("../core/engine/measure.generated.js", { spy: true });
vi.mock("../core/engine/place.generated.js", { spy: true });
vi.mock("../core/engine/shape.generated.js", { spy: true });
vi.mock("../core/strategies/tree.generated.ts", { spy: true });

const GOLDEN = join(import.meta.dirname, "../__golden__");
const golden = (file: string): string => readFileSync(join(GOLDEN, file), "utf8");

describe("the golden files with the measure, shapes and place passes on modules", () => {
  beforeEach(() => vi.clearAllMocks());

  it("has two files for each example and no other file", () => {
    expect(readdirSync(GOLDEN).toSorted()).toEqual(examples.flatMap(({ name }) => [`${name}.json`, `${name}.svg`]).toSorted());
  });

  it.each(examples)("gives the bytes of the files of $name", ({ name, title, input, options }) => {
    const out = layout(input, options);
    expect(goldenJson(out)).toBe(golden(`${name}.json`));
    expect(toSVG(out, { title })).toBe(golden(`${name}.svg`));
    expect(measureOf).toHaveBeenCalled();
    expect(placeOf).toHaveBeenCalled();
  });

  // Only this example has the strategy `tree`, which reads the shapes. The tests `shape-vex.test.ts` and
  // `tree-vex.test.ts` compare the bits of these two modules on more trees.
  it("calls the shapes module and the tree module in the example tidy-tree", () => {
    const { input, options } = examples.find(({ name }) => name === "tidy-tree")!;
    layout(input, options);
    expect(nodeShape).toHaveBeenCalled();
    expect(treeOf).toHaveBeenCalled();
  });
});
