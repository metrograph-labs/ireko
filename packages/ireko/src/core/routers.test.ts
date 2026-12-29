import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import type { Point, Rect } from "./geometry.ts";
import type { RouteInput, Router } from "./router.ts";
import { avoid, orthogonal, straight } from "./routers.ts";

// ireko 0.3.5 had its own code for the three routers. The digests of this file come from that code.

const box = (x: number, y: number, width: number, height: number): Rect => ({ x, y, width, height });

const OBSTACLES: readonly (readonly Rect[])[] = [
  [],
  [box(45, -10, 20, 60)],
  [box(-70, 30, 200, 12), box(50, -40, 14, 50), box(-45, -30, 25, 90)],
];

/** The inputs: a target at 64 places around a source, with each direction and each set of obstacles. */
const INPUTS: readonly RouteInput[] = [-130, -61, -24, -3, 8, 33, 75.5, 140].flatMap((x) =>
  [-120, -52, -20, 0, 6, 29.25, 71, 150].flatMap((y) =>
    ([undefined, "down", "up", "left", "right"] as const).flatMap((direction) =>
      OBSTACLES.map((obstacles) => ({ id: "e", kind: "extra" as const, source: box(0, 0, 40, 24), target: box(x, y, 31, 18), obstacles, ...(direction && { direction }) })),
    ),
  ),
);

const digest = (values: readonly unknown[]): string => createHash("sha256").update(JSON.stringify(values)).digest("hex").slice(0, 16);
const round = (n: number): number => Math.round(n * 1e6) / 1e6 + 0;
const routesOf = (router: Router): (readonly Point[])[] => INPUTS.map((input) => router.route(input));

/** This function gives the cost of a route of `avoid`: its length, and 40 for each bend. */
const costOf = (points: readonly Point[]): number =>
  points.slice(1).reduce((sum, q, i) => sum + Math.hypot(q.x - (points[i]?.x ?? 0), q.y - (points[i]?.y ?? 0)), 40 * (points.length - 2));

describe("the built-in routers", () => {
  it("draw the routes of ireko 0.3.5, for straight and orthogonal", () => {
    const form = (router: Router): string => digest(routesOf(router).map((points) => points.map((p) => [round(p.x), round(p.y)])));
    expect({ straight: form(straight), orthogonal: form(orthogonal) }).toEqual({ straight: "31e764446c13f321", orthogonal: "646066aa00a520bc" });
  });

  // Two routes of one edge can have the same cost, and highways can choose the other one.
  it("draw a route of the cost of ireko 0.3.5, for avoid", () => {
    expect(digest(routesOf(avoid).map((points) => round(costOf(points))))).toBe("40a5bd5615d7da3e");
  });
});

describe("the source of the routes", () => {
  it("is highways, for each built-in router and for the default router of a layout", async () => {
    vi.resetModules();
    const calls: string[] = [];
    const mark = (name: string) => () => {
      calls.push(name);
      return { routes: [{ edge: "e", points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }] };
    };
    vi.doMock("@mark1russell7/highways/simple", () => ({ straightRoutes: mark("straight"), elbowRoutes: mark("elbow"), aroundRoutes: mark("around") }));
    try {
      const { layout } = await import("./engine.ts");
      const input = { root: { id: "root", children: [{ id: "a" }, { id: "b" }] } };
      const read = (options?: { router: string }): { points: unknown[]; names: string[] } => {
        calls.length = 0;
        const { edges } = layout(input, options);
        return { points: edges.map((e) => e.points), names: [...new Set(calls)] };
      };
      const marked = [[{ x: 1, y: 1 }, { x: 2, y: 2 }], [{ x: 1, y: 1 }, { x: 2, y: 2 }]];
      expect(read()).toEqual({ points: marked, names: ["straight"] });
      expect(read({ router: "straight" })).toEqual({ points: marked, names: ["straight"] });
      expect(read({ router: "orthogonal" })).toEqual({ points: marked, names: ["elbow"] });
      expect(read({ router: "avoid" })).toEqual({ points: marked, names: ["around"] });
    } finally {
      vi.doUnmock("@mark1russell7/highways/simple");
      vi.resetModules();
    }
  });
});
