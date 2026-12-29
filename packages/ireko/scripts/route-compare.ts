/**
 * This script compares the routers of ireko with the routers of `@mark1russell7/highways` on the sample set of ireko.
 * The sample set is the examples of the package and 300 random trees with extra edges, from a fixed seed.
 *
 * `node scripts/route-compare.ts` prints one table in Markdown. Each row is one router on one set: the crossings, the
 * length, the bends, and the pairs of an edge and a box that the edge goes through.
 */
import { bendCount, cornersRouter, drawnCrossings, polylineLength, segmentHitsBox, straightRouter } from "@mark1russell7/highways";
import fc from "fast-check";
import { layout } from "../src/core/engine.ts";
import type { Layout, LayoutInput, LayoutOptions } from "../src/core/model.ts";
import type { GraphRouter } from "../src/core/router.ts";
import { examples } from "../src/examples/index.ts";
import { inputArbitrary } from "../src/test/arbitrary.ts";

/** The four measures of a set of drawings. A lower value is better for each one. */
export interface RouteMeasures {
  readonly edges: number;
  readonly crossings: number;
  readonly length: number;
  readonly bends: number;
  readonly through: number;
}

/** This function gives the measures of one drawing. An end of an edge, a box in it and a container that holds it do not count as `through`. */
export function measureRoutes(out: Layout): RouteMeasures {
  const container = new Map(out.nodes.map((n) => [n.id, n.container]));
  const holds = (a: string, b: string): boolean => {
    for (let c = container.get(b); c !== undefined; c = container.get(c)) if (c === a) return true;
    return false;
  };
  const free = (id: string, end: string): boolean => id !== end && !holds(id, end) && !holds(end, id);
  let length = 0;
  let bends = 0;
  let through = 0;
  for (const e of out.edges) {
    length += polylineLength(e.points);
    bends += bendCount(e.points);
    for (const n of out.nodes) {
      if (!free(n.id, e.source) || !free(n.id, e.target)) continue;
      const box = { x: n.x, y: n.y, w: n.width, h: n.height };
      if (e.points.some((p, i) => i > 0 && segmentHitsBox(e.points[i - 1] ?? p, p, box))) through += 1;
    }
  }
  return { edges: out.edges.length, crossings: drawnCrossings(out.edges.map((e) => e.points)), length, bends, through };
}

/** One router of the table: a built-in router of ireko, or a router of highways through the option `graphRouter`. */
interface Arm {
  readonly name: string;
  readonly options: LayoutOptions;
}

const highways = (name: string, graphRouter: GraphRouter): Arm => ({ name: `highways ${name}`, options: { router: "straight", graphRouter } });

const ARMS: readonly Arm[] = [
  { name: "ireko straight", options: { router: "straight" } },
  highways("straight", straightRouter),
  { name: "ireko orthogonal", options: { router: "orthogonal" } },
  { name: "ireko avoid", options: { router: "avoid" } },
  highways("corners", cornersRouter({ name: "corners", inner: "corners", outside: "clamp" })),
  highways("corners, inner gutter", cornersRouter({ name: "gutter", inner: "gutter", outside: "clamp" })),
];

/** The count of the random trees. */
const TREES = 300;

const SETS: readonly { readonly name: string; readonly inputs: readonly { readonly input: LayoutInput; readonly options?: LayoutOptions }[] }[] = [
  { name: "examples", inputs: examples.map((e) => ({ input: e.input, ...(e.options === undefined ? {} : { options: e.options }) })) },
  { name: "random trees", inputs: fc.sample(inputArbitrary({ maxDepth: 3, maxChildren: 4 }), { numRuns: TREES, seed: 20261229 }).map((input) => ({ input })) },
];

/** This function gives the sum of the measures of an arm over a set. */
function total(arm: Arm, set: (typeof SETS)[number]): RouteMeasures & { readonly failed: number } {
  const sum = { edges: 0, crossings: 0, length: 0, bends: 0, through: 0, failed: 0 };
  for (const { input, options } of set.inputs) {
    const out = layout(input, { ...options, ...arm.options, audit: false });
    const m = measureRoutes(out);
    for (const key of ["edges", "crossings", "length", "bends", "through"] as const) sum[key] += m[key];
    sum.failed += out.issues.filter((i) => i.code === "ROUTER_FAILED").length;
  }
  return sum;
}

if (import.meta.main) {
  const rows = SETS.flatMap((set) =>
    ARMS.map((arm) => {
      const t = total(arm, set);
      return `| ${set.name} | ${arm.name} | ${String(t.edges)} | ${String(t.crossings)} | ${String(Math.round(t.length))} | ${String(t.bends)} | ${String(t.through)} | ${String(t.failed)} |`;
    }),
  );
  process.stdout.write(`| Set | Router | Edges | Crossings | Length | Bends | Edges through boxes | Failed |\n| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |\n${rows.join("\n")}\n`);
}
