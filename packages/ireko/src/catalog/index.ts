/**
 * The strategy catalog of ireko: each strategy, each router and each option as data. A chooser shows them with no code
 * for each strategy. The form is `strategy-catalog/1` of `@mark1russell7/layout-contract`, and the file
 * `ireko/strategy-catalog.json` holds the same data with the version of the package.
 *
 * ```ts
 * import { strategyCatalog } from "ireko/strategy-catalog";
 *
 * const layouts = strategyCatalog.strategies.filter((s) => s.step === "layout");
 * ```
 *
 * The catalog starts from the declarations of the engine, so an option of a strategy is in the catalog without more work.
 */
import { builtinRouters, builtinStrategies } from "../core/engine.ts";
import type { OptionSpec } from "../core/options.ts";
import { forceDeclaration } from "../core/strategies/force-options.ts";

/** The declaration of one option in the catalog. */
export type CatalogOption =
  | { readonly type: "number" | "integer"; readonly describe: string; readonly min: number; readonly max: number; readonly default: number }
  | { readonly type: "boolean"; readonly describe: string; readonly default: boolean }
  | { readonly type: "enum"; readonly describe: string; readonly values: readonly string[]; readonly default: string };

/** One strategy or one router of the catalog. */
export interface CatalogEntry {
  /** The name in the catalog: the step, a slash and the identifier. */
  readonly key: string;
  /** The name that a node (`layout`) or the layout options (`router`) use. */
  readonly id: string;
  /** The step of the engine: `layout` arranges the children of a node, and `route` draws the edges. */
  readonly step: "layout" | "route";
  /** The group in a chooser. */
  readonly family: string;
  readonly kind: "single";
  readonly describe: string;
  /** The values that the strategy takes, for each dimension. */
  readonly supports: Readonly<Record<string, readonly string[]>>;
  /** The limits of the strategy. It is empty, because the limits of ireko are limits of the engine (`EngineConfig.limits`). */
  readonly limits: Readonly<Record<string, never>>;
  readonly deterministic: true;
  /** If true, the engine does not have the strategy until the caller registers it. */
  readonly optIn: boolean;
  readonly options: Readonly<Record<string, CatalogOption>>;
}

/** The data of a catalog, without its version. */
export interface StrategyCatalogSource {
  readonly engine: string;
  readonly strategies: readonly CatalogEntry[];
}

/** The group of each strategy and each router. A test fails when a built-in one has no group. */
const FAMILIES: Readonly<Record<string, string>> = { grid: "grid", columns: "grid", tree: "tree", radial: "tree", layers: "layered", force: "force", straight: "direct", orthogonal: "orthogonal", avoid: "orthogonal" };

/**
 * The end of the control of each number option that has no largest value. A larger value is also valid.
 * The key is the name of the option, because an option with one name has one meaning in each strategy.
 */
export const CONTROL_MAX: Readonly<Record<string, number>> = { columns: 12, distance: 200, laneHeader: 80, iterations: 1000, springLength: 1000, repulsion: 1_000_000, margin: 200, aspect: 4, rounds: 10 };

/** This function gives the declaration of one option. The catalog has no type for a free text, so a text option gives nothing. */
function optionOf(name: string, spec: OptionSpec): CatalogOption | undefined {
  switch (spec.type) {
    case "number": {
      const max = spec.max ?? CONTROL_MAX[name];
      if (spec.min === undefined || max === undefined) throw new RangeError(`The option "${name}" has no range for a control. Add it to CONTROL_MAX.`);
      return { type: spec.integer === true ? "integer" : "number", describe: spec.description, min: spec.min, max, default: spec.default };
    }
    case "boolean":
      return { type: "boolean", describe: spec.description, default: spec.default };
    case "enum":
      return { type: "enum", describe: spec.description, values: spec.values, default: spec.default };
    case "text":
      return undefined;
  }
}

/** This function gives the entry of one strategy or one router. */
function entryOf(step: "layout" | "route", item: { readonly type: string; readonly description: string }, options: Readonly<Record<string, OptionSpec>>, optIn: boolean): CatalogEntry {
  const family = FAMILIES[item.type];
  if (family === undefined) throw new RangeError(`"${item.type}" has no group in the catalog.`);
  const declared: Record<string, CatalogOption> = {};
  for (const [name, spec] of Object.entries(options)) {
    const option = optionOf(name, spec);
    if (option !== undefined) declared[name] = option;
  }
  return {
    key: `${step}/${item.type}`,
    id: item.type,
    step,
    family,
    kind: "single",
    describe: item.description,
    // A strategy sets the positions of the nodes, and a router keeps them.
    supports: step === "layout" ? { mode: ["linked", "nested"], nodePositions: ["engine"] } : { nodePositions: ["host"] },
    limits: {},
    deterministic: true,
    optIn,
    options: declared,
  };
}

const byKey = (a: CatalogEntry, b: CatalogEntry): number => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/** The strategies and the routers of ireko, in the order of their keys. The strategy `force` is opt-in. */
export const strategyCatalog: StrategyCatalogSource = /* @__PURE__ */ (() => ({
  engine: "ireko",
  strategies: [
    ...builtinStrategies.map((s) => entryOf("layout", s, s.options, false)),
    entryOf("layout", forceDeclaration, forceDeclaration.options, true),
    ...builtinRouters.map((r) => entryOf("route", r, {}, false)),
  ].toSorted(byKey),
}))();
