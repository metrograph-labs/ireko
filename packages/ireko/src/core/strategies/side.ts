/** The side of a node where its linked children go, the direction of the tree edges for each side, and the place of the children. */
import type { Point, Size } from "../geometry.ts";
import type { Direction } from "../strategy.ts";

/** The sides of a node. */
export type Side = "bottom" | "top" | "left" | "right";

/** The direction of the tree edges for each side: the children below the node give edges that go down. */
export const DIRECTION: Readonly<Record<Side, Direction>> = { bottom: "down", top: "up", left: "left", right: "right" };

/** This function gives the top-left corner of a block of linked children of the size `p`, relative to the node box. The block is centered on the side. */
export function originOf(side: Side, self: Size, p: Size, distance: number): Point {
  switch (side) {
    case "bottom":
      return { x: (self.width - p.width) / 2, y: self.height + distance };
    case "top":
      return { x: (self.width - p.width) / 2, y: -distance - p.height };
    case "right":
      return { x: self.width + distance, y: (self.height - p.height) / 2 };
    case "left":
      return { x: -distance - p.width, y: (self.height - p.height) / 2 };
  }
}
