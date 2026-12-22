/**
 * The graph route phase. It gives all the boxes and all the edges to a graph router, and its routes replace the routes
 * of the route phase.
 *
 * - The obstacles are all the boxes, the containers too. A root in the nested mode holds each other box, so it is not an obstacle.
 * - When an edge joins boxes of two containers, the router also gets one frame that holds all the boxes. A router
 *   that works in one container at a time then finds a container that holds the two ends. Without the frame, the routers of
 *   highways draw a line through the boxes. The nested root is the frame. Without a nested root, the frame is a box around all the nodes.
 * - An edge between a container and a box inside it keeps its route. The two boxes have no clear border between them.
 * - A route that goes through a box gives the finding `EDGE_THROUGH_BOX`. An end of the edge and a container that holds an end do not count.
 * - A missing or bad route, or a router that throws, gives the finding `ROUTER_FAILED`. The edge keeps its route.
 */
import { inflate, unionAll, type Rect } from "../geometry.ts";
import type { Issue, PlacedEdge, PlacedNode } from "../model.ts";
import type { GraphRoute, GraphRouter } from "../router.ts";
import { cleanRoute } from "./route.ts";

/** The space between the frame and the boxes when the layout has no nested root. A route can go around the outer boxes in it. */
const FRAME_MARGIN = 24;

/** This function gives the edges with the routes of `router`. It adds its findings to `issues`. */
export function graphRoute(router: GraphRouter, nodes: readonly PlacedNode[], edges: readonly PlacedEdge[], issues: Issue[]): PlacedEdge[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  /** This function gives the nested container of the box `id`. */
  const outside = (id: string): string | undefined => byId.get(id)?.container;
  /** This function tells if the box `a` holds the box `b` through nested containers. */
  const holds = (a: string, b: string): boolean => {
    for (let c = outside(b); c !== undefined; c = outside(c)) if (c === a) return true;
    return false;
  };
  const name = router.name ?? "graph";
  const failed = (edge: string | undefined, problem: string): void => {
    issues.push({ code: "ROUTER_FAILED", severity: "error", message: `The graph router "${name}" ${problem} The edge keeps its first route.`, ...(edge === undefined ? {} : { edge }) });
  };

  /** This function tells if one end of the edge holds the other end. */
  const tied = (e: PlacedEdge): boolean => holds(e.source, e.target) || holds(e.target, e.source);
  const routed = edges.filter((e) => !tied(e));
  const framed = routed.some((e) => outside(e.source) !== outside(e.target));
  // The router gets the nested root only as the frame. The frame of another root has an identifier that no node has.
  // The root is the first box, because each container comes before the boxes in it.
  const [root] = nodes;
  const nested = root?.mode === "nested";
  const hidden = nested && !framed ? root.id : undefined;
  const around = framed && !nested;
  let outer = "frame";
  while (byId.has(outer)) outer += "~";
  const boxes: readonly (Rect & { readonly id: string; readonly container?: string })[] = around ? [{ id: outer, ...inflate(unionAll(nodes), FRAME_MARGIN) }, ...nodes] : nodes;
  let routes: readonly GraphRoute[];
  try {
    const result = router.route({
      nodes: boxes
        .filter((n) => n.id !== hidden)
        .map((n) => {
          const parent = n.container ?? (around && n.id !== outer ? outer : hidden);
          return { id: n.id, box: { x: n.x, y: n.y, w: n.width, h: n.height }, ...(parent === undefined || parent === hidden ? {} : { parent }) };
        }),
      edges: routed.map((e) => ({ id: e.id, source: { node: e.source }, target: { node: e.target } })),
    });
    // A router of the user can give anything, so the check reads the result as unknown data first.
    const raw: unknown = result.routes;
    if (!Array.isArray(raw)) throw new TypeError("The result has no list of routes.");
    routes = result.routes;
  } catch (error) {
    failed(undefined, `threw: ${error instanceof Error ? error.message : String(error)}`);
    return [...edges];
  }

  const byEdge = new Map(routes.map((r) => [r.edge, r]));
  return edges.map((e) => {
    if (tied(e)) return e;
    const route = byEdge.get(e.id);
    const points = cleanRoute(route?.points);
    if (route === undefined || points === undefined) {
      failed(e.id, `gave no route or a bad route for the edge "${e.id}".`);
      return e;
    }
    const listed: readonly string[] = Array.isArray(route.through) ? route.through : [];
    const through = listed.filter((id) => byId.has(id) && [e.source, e.target].every((end) => id !== end && !holds(id, end)));
    if (through.length > 0) {
      issues.push({ code: "EDGE_THROUGH_BOX", severity: "warning", message: `The edge "${e.id}" goes through the boxes ${through.map((id) => `"${id}"`).join(", ")}.`, edge: e.id, detail: { boxes: through, router: name } });
    }
    return { ...e, points };
  });
}
