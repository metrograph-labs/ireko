/**
 * The shape of a linked node with a module of the Vex compiler (`shape.generated.js`). The module comes from the
 * program `NODE_SHAPE` of metrograph-labs/vex at the commit that the job `bytes` of `ci.yml` pins. The entry
 * `ireko/shapes` uses this code, and the entry `ireko` does not import it.
 *
 * The module sorts two cuts for each band, also when many bands have the same cuts. Children side by side have the same
 * levels, so `joinLevels` joins their bands first. The code of ireko removes equal cuts with a `Set` for the same reason.
 * A row with no equal levels gets no gain, and it pays for the copies of its bands. `docs/REVIEW.md` has the times (§16.3).
 */
import { at } from "../at.ts";
import type { Size } from "../geometry.ts";
import type { Band, Shape } from "../strategy.ts";
import { nodeShape } from "./shape.generated.js";
import { MAX_BANDS, moveShape, type ShapePart } from "./shape.ts";

/** A band of this file. `joinLevels` makes it wider. */
type WideBand = { -readonly [K in keyof Band]: Band[K] };

/**
 * This function gives the bands of all the children on one axis. Neighbor children whose bands have the same levels (the
 * same `from` and `to`) give one list of bands, and each band of it covers the bands of its level. The bands are copies
 * of this file, so the function changes them in place.
 *
 * The bands of one child go up and do not overlap, and no `max` is less than its `min`. Each shape of the engine has these
 * properties. With them, the module gives the same bits for the joined list. It keeps the first of two equal numbers, and
 * this function does too, so -0 and 0 stay as they are.
 */
function joinLevels(lists: readonly (readonly WideBand[])[]): WideBand[] {
  const out: WideBand[] = [];
  // The place in `out` of the last list that did not join.
  let start = 0;
  for (const list of lists) {
    if (!list.every((b, i) => b.from === out[start + i]?.from && b.to === out[start + i]?.to)) start = out.length;
    list.forEach((b, i) => {
      const a = (out[start + i] ??= b);
      if (b.min < a.min) a.min = b.min;
      if (b.max > a.max) a.max = b.max;
    });
  }
  return out;
}

/**
 * This function gives the shape of a linked node with the module. The module gets one record with the bands of all the
 * children. Their offsets are in the bands, so the record has the offset -0: `x + -0` is `x` for each number.
 */
export function vexLinkedShape(own: Size, parts: readonly ShapePart[]): Shape {
  const moved = parts.map((p) => moveShape(p.shape, p.x, p.y));
  const record = { ox: -0, oy: -0, rows: joinLevels(moved.map((s) => s.rows)), cols: joinLevels(moved.map((s) => s.columns)) };
  const value = at(nodeShape([record], { w: own.width, h: own.height, limit: MAX_BANDS }), 0);
  if ("vexError" in value) throw new RangeError("ireko: the shape of a node is not finite.");
  return { rows: value[0], columns: value[1] };
}
