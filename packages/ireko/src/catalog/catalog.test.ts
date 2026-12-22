import { readFileSync } from "node:fs";
import { checkCatalog, parseStrategyCatalog, writeStrategyCatalog, type RegistryEntry } from "@mark1russell7/layout-contract";
import { describe, expect, it } from "vitest";
import { createEngine } from "../core/engine.ts";
import type { LayoutInput, Mode } from "../core/model.ts";
import { defaultsOf, type OptionSpec } from "../core/options.ts";
import { forceStrategy } from "../strategies/force.ts";
import { strategyCatalog } from "./index.ts";

const text = (path: string): string => readFileSync(new URL(path, import.meta.url), "utf8");
const engine = createEngine({ strategies: [forceStrategy] });

/** The input of the runs: a node with 5 children, with a small subtree and with edges between the children. */
const inputOf = (layout: string, mode: Mode): LayoutInput => ({
  root: { id: "r", layout, mode, children: [{ id: "a" }, { id: "b", children: [{ id: "b1" }, { id: "b2" }] }, { id: "c" }, { id: "d" }, { id: "e" }] },
  edges: [
    { source: "a", target: "b" },
    { source: "b", target: "c" },
    { source: "a", target: "e" },
  ],
});

/** The options of a strategy that the catalog can hold: the format has no type for a free text. */
const listed = (options: Readonly<Record<string, OptionSpec>>): Record<string, OptionSpec> => Object.fromEntries(Object.entries(options).filter(([, spec]) => spec.type !== "text"));

describe("strategyCatalog", () => {
  it("agrees with the strategies and the routers of the engine", () => {
    const builtin = createEngine();
    const registry: RegistryEntry[] = [
      ...[...engine.strategies.values()].map((s): RegistryEntry => ({
        key: `layout/${s.type}`,
        defaults: defaultsOf<Record<string, unknown>>(listed(s.options) as never),
        optIn: !builtin.strategies.has(s.type),
        run: () => JSON.stringify(engine.layout(inputOf(s.type, "nested"))),
      })),
      ...[...engine.routers.values()].map((r): RegistryEntry => ({ key: `route/${r.type}`, defaults: {}, optIn: false, run: () => JSON.stringify(engine.layout(inputOf("grid", "nested"), { router: r.type })) })),
    ];
    const modes = (["linked", "nested"] as const).map((mode) => ({
      field: "mode",
      value: mode,
      refuses: (key: string) => (key.startsWith("layout/") ? engine.layout(inputOf(key.slice("layout/".length), mode)).issues.length > 0 : undefined),
    }));
    const check = checkCatalog(strategyCatalog, registry, { probes: modes });
    expect(check.faults).toEqual([]);
    expect(check.notMatched).toEqual([]);
    expect(registry).toHaveLength(9);
  });

  it("has a group, a range and a default for each option, and no option with a free text", () => {
    const layers = strategyCatalog.strategies.find((s) => s.key === "layout/layers");
    expect(Object.keys(layers?.options ?? {})).toEqual(["side", "distance", "align", "laneHeader"]);
    expect(layers?.options["distance"]).toEqual({ type: "number", describe: "The distance between two layers. The value 0 means 2 times the gap.", min: 0, max: 200, default: 0 });
    expect(strategyCatalog.strategies.filter((s) => s.optIn).map((s) => s.key)).toEqual(["layout/force"]);
  });

  it("is the file strategy-catalog.json with the version of the package", () => {
    const { version } = JSON.parse(text("../../package.json")) as { version: string };
    const file = text("../../strategy-catalog.json");
    expect(file).toBe(writeStrategyCatalog(strategyCatalog, version));
    expect(parseStrategyCatalog(JSON.parse(file))).toMatchObject({ ok: true, catalog: { schema: "strategy-catalog/1", engine: "ireko", version } });
  });
});
