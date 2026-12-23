/**
 * The declaration of the strategy `tree`: its name, its description and its options, with no code of the layout. The
 * strategy of ireko and the strategy with the module of Vex both use it, so neither one carries the code of the other.
 */
import type { Strategy } from "../strategy.ts";

/** The options of the strategy `tree`. */
export interface TreeOptions {
  /** The side of the node where the children go. */
  readonly side: "bottom" | "top" | "left" | "right";
  /** The distance between the node and its children. The value 0 means 1.5 times the gap. */
  readonly distance: number;
  /** The place of the node along the row of its children: over the middle, the first child or the last child. */
  readonly align: "center" | "start" | "end";
}

/** The name, the description and the options of the strategy `tree`. */
export const treeDeclaration: Pick<Strategy<TreeOptions>, "type" | "description" | "shapes" | "options"> = {
  type: "tree",
  description: "The tree strategy puts the children in one row and packs the subtrees by their shapes, so a small subtree fits under the edge of a large one.",
  shapes: true,
  options: {
    side: { type: "enum", values: ["bottom", "top", "left", "right"], default: "bottom", description: "The side of the node where the children go." },
    distance: { type: "number", default: 0, min: 0, description: "The distance between the node and its children. The value 0 means 1.5 times the gap." },
    align: { type: "enum", values: ["center", "start", "end"], default: "center", description: "The place of the node along the row of its children: over the middle, the first child or the last child." },
  },
};
