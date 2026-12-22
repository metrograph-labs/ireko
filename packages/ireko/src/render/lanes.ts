/**
 * The boxes that a renderer draws. A renderer draws a lane as a container with the name of the lane as its label.
 * Each lane comes after the node that it belongs to, so the nodes in the lane are above it.
 */
import type { Layout, PlacedNode } from "../core/model.ts";

/** A box that a renderer draws: a node, or a lane with `lane: true`. */
export interface PaintBox extends PlacedNode {
  /** If true, the box is a lane. It is not in the nodes of the layout, and `pick` does not find it. */
  readonly lane?: true;
}

/** This function gives the nodes and the lanes of a layout, in paint order. The identifier of a lane is `lane:<node>:<name>`. */
export function boxesOf(layout: Layout): readonly PaintBox[] {
  const { nodes, lanes } = layout;
  if (lanes === undefined) return nodes;
  return nodes.flatMap((n): PaintBox[] => {
    const holder = n.mode === "nested" ? n.id : n.container;
    const own = lanes.filter((l) => l.node === n.id);
    return [
      n,
      ...own.map(({ name, x, y, width, height, scale }): PaintBox => ({
        id: `lane:${n.id}:${name}`,
        label: name,
        x,
        y,
        width,
        height,
        parent: n.id,
        ...(holder === undefined ? {} : { container: holder }),
        depth: n.depth + 1,
        mode: "nested",
        layout: n.layout,
        scale,
        clip: false,
        childCount: 1,
        lane: true,
      })),
    ];
  });
}
