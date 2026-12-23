/**
 * The shape of a linked node with a module of the Vex compiler (`shape.generated.js`). The module comes from the
 * program `NODE_SHAPE` of metrograph-labs/vex at the commit that the job `bytes` of `ci.yml` pins. The entry
 * `ireko/shapes` uses this code, and the entry `ireko` does not import it.
 */
import { at } from "../at.ts";
import type { Size } from "../geometry.ts";
import type { Shape } from "../strategy.ts";
import { nodeShape } from "./shape.generated.js";
import { boxShape, MAX_BANDS, type ShapePart } from "./shape.ts";

/**
 * This function gives the shape of a linked node with the module. The records of the module are the children. A node
 * without children has the shape of its box, as in the code of ireko.
 */
export function vexLinkedShape(own: Size, parts: readonly ShapePart[]): Shape {
  if (parts.length === 0) return boxShape(own);
  const records = parts.map((p) => ({ ox: p.x, oy: p.y, rows: p.shape.rows, cols: p.shape.columns }));
  // The module gives the shape of the node at each record. The first record has it.
  const value = at(nodeShape(records, { w: own.width, h: own.height, limit: MAX_BANDS }), 0);
  if ("vexError" in value) throw new RangeError("ireko: the shape of a node is not finite.");
  return { rows: value[0], columns: value[1] };
}
