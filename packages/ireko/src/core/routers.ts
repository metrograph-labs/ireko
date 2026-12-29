/**
 * The built-in routers: `straight`, `orthogonal` and `avoid`. ireko has no routing code of its own.
 * Each router gives the boxes of one edge to a function of `@mark1russell7/highways`, as a graph with one edge.
 */
import { aroundRoutes, elbowRoutes, straightRoutes, type Graph, type Node, type Result, type Side } from "@mark1russell7/highways/simple";
import { at } from "./at.ts";
import { centerOf, type Rect } from "./geometry.ts";
import { defineRouter, nestedPair, type RouteInput, type Router } from "./router.ts";
import type { Direction } from "./strategy.ts";

/** The side of the parent where a tree edge starts, and the side of the child where it ends. */
const SIDES: Readonly<Record<Direction, readonly Side[]>> = { down: ["south", "north"], up: ["north", "south"], left: ["west", "east"], right: ["east", "west"] };

/** This function gives a node of the graph. A tree edge with a direction gives the node a plug on a side. */
const nodeOf = (id: string, { x, y, width: w, height: h }: Rect, side?: Side): Node => ({ id, box: { x, y, w, h }, ...(side && { ports: [{ id, side }] }) });

/** This function gives the graph of one edge: its two boxes and its obstacles. */
function graphOf({ source, target, direction, obstacles = [] }: RouteInput): Graph {
  const [from, to] = direction ? SIDES[direction] : [];
  return {
    nodes: [nodeOf("s", source, from), nodeOf("t", target, to), ...obstacles.map((r, i) => nodeOf(String(i), r))],
    edges: [{ id: "e", source: { node: "s", port: "s" }, target: { node: "t", port: "t" } }],
  };
}

/** This function makes a router from a function of highways. The edge of a nested pair joins the two centers, because it has no border to start from. */
function routerOf(type: string, description: string, routes: (graph: Graph) => Result): Router {
  return defineRouter({
    type,
    description,
    route: (input) => (nestedPair(input.source, input.target) ? [centerOf(input.source), centerOf(input.target)] : at(routes(graphOf(input)).routes, 0).points),
  });
}

/** The router `straight` draws one segment between the edges of the two boxes. */
export const straight: Router = routerOf("straight", "The straight router draws one segment between the edges of the two boxes, on the line between their centers.", straightRoutes);

/**
 * The router `orthogonal` draws horizontal and vertical segments. The edge leaves the side of the source that faces
 * the target, and it turns at the middle of the gap between the boxes. The children of a row share the turn, as in an organization chart.
 */
export const orthogonal: Router = routerOf("orthogonal", "The orthogonal router draws horizontal and vertical segments. It turns at the middle of the gap between the boxes.", elbowRoutes);

/**
 * The router `avoid` draws horizontal and vertical segments that go around the other boxes, with few bends.
 * The engine picks the obstacles, so the search reads each one.
 */
export const avoid: Router = { ...routerOf("avoid", "The avoid router draws horizontal and vertical segments that go around the other boxes.", aroundRoutes), obstacles: true };
