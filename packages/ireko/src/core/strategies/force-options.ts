/**
 * The declaration of the strategy `force`: its name, its description and its options, with no code of the layout.
 * The strategy uses it, and the strategy catalog reads it. Thus the catalog does not contain the relaxation.
 */
import type { Strategy } from "../strategy.ts";

/** The options of the strategy `force`. */
export interface ForceOptions {
  /** The number of force steps. */
  readonly iterations: number;
  /** The length at which a spring has no force. The value 0 means 2 times the mean of the larger side of each extent. */
  readonly springLength: number;
  /** The strength of the repulsion between two children. The value 0 means the square of the spring length. */
  readonly repulsion: number;
  /** The stiffness of the spring of each edge, 0.5 at most. With more, one spring step moves the two ends past the spring length. */
  readonly strength: number;
  /** The smallest distance between two extents. The value 0 means the gap. */
  readonly margin: number;
  /** In the linked mode, the distance between the node and its children. The value 0 means 1.5 times the gap. */
  readonly distance: number;
  /** The accuracy of the repulsion of far children, from 0 to 1. With 0, each pair repels exactly. With more, many children are faster. */
  readonly theta: number;
  /** The order of the children in the start grid: `id` for the order of the identifiers, `order` for the order of the children. */
  readonly start: "id" | "order";
  /** The target for the width of the content divided by its height. The value 0 means no target: the forces give the shape. */
  readonly aspect: number;
  /** The largest number of layouts of the search for `aspect`. The time grows with it. With 1, the first layout is the result. */
  readonly rounds: number;
}

/** The name, the description and the options of the strategy `force`. */
export const forceDeclaration: Pick<Strategy<ForceOptions>, "type" | "description" | "options"> = {
  type: "force",
  description: "The force strategy arranges the children with a force-directed relaxation. Each edge between two children is a spring.",
  options: {
    iterations: { type: "number", default: 150, min: 0, integer: true, description: "The number of force steps." },
    springLength: { type: "number", default: 0, min: 0, description: "The length at which a spring has no force. With 0, it is 2 times the mean of the larger side of each extent." },
    repulsion: { type: "number", default: 0, min: 0, description: "The strength of the repulsion between two children. With 0, it is the square of the spring length." },
    strength: { type: "number", default: 0.08, min: 0, max: 0.5, description: "The stiffness of the spring of each edge, 0.5 at most. With more, one spring step moves the two ends past the spring length." },
    margin: { type: "number", default: 0, min: 0, description: "The smallest distance between two extents. With 0, it is the gap." },
    distance: { type: "number", default: 0, min: 0, description: "In the linked mode, the distance between the node and its children. With 0, it is 1.5 times the gap." },
    theta: { type: "number", default: 0, min: 0, max: 1, description: "The accuracy of the repulsion of far children. With 0, each pair repels exactly. With more, a far group repels as one child, and many children are faster." },
    start: { type: "enum", values: ["id", "order"], default: "id", description: "The order of the children in the start grid. With id, it is the order of the identifiers. With order, it is the order of the children." },
    aspect: { type: "number", default: 0, min: 0, description: "The target for the width of the content divided by its height. With 0, there is no target, and the forces give the shape." },
    rounds: { type: "number", default: 3, min: 1, integer: true, description: "The largest number of layouts of the search for the option aspect. The time grows with it." },
  },
};
