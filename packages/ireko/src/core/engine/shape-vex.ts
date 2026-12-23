/**
 * The shape of a linked node with a module of the Vex compiler (`shape.generated.js`). The module comes from the
 * program `NODE_SHAPE` of metrograph-labs/vex at the commit that the job `bytes` of `ci.yml` pins. The entry
 * `ireko/shapes` uses this code, and the entry `ireko` does not import it.
 *
 * The module sorts two cuts for each band, also when many bands have the same cuts. Children side by side have the same
 * levels, so `shapeRecords` joins their bands first. The code of ireko removes equal cuts with a `Set` for the same reason.
 */
import { at } from "../at.ts";
import type { Size } from "../geometry.ts";
import type { Band, Shape } from "../strategy.ts";
import { nodeShape, type ShapeRecord } from "./shape.generated.js";
import { boxShape, MAX_BANDS, type ShapePart } from "./shape.ts";

/** The bands of one or more children on one axis, with their offset along the axis and across it. */
interface Levels {
  readonly bands: readonly Band[];
  readonly along: number;
  readonly across: number;
}

/**
 * This function adds the bands of the next child to the lists of an axis. A child with the same levels as the last list
 * adds no list. Each band of the last list then covers the two bands of its level.
 *
 * Two lists with the same levels have the same offset along the axis. Their bands have the same ends in the same order.
 * A level has a size, and the levels of a list do not overlap.
 *
 * The module gives the same bits for the joined list. It keeps the first of two equal numbers, and this function does too,
 * so -0 and 0 stay as they are. The joined list has the offset -0 across the axis, because `x + -0` is `x` for each number.
 */
function addLevels(lists: Levels[], next: Levels): void {
  const last = lists.at(-1);
  if (last?.along !== next.along || last.bands.length !== next.bands.length) {
    lists.push(next);
    return;
  }
  const bands: Band[] = [];
  let end = -Infinity;
  for (const a of last.bands) {
    const b = at(next.bands, bands.length);
    const { from, to } = a;
    const min = a.min + last.across;
    const max = a.max + last.across;
    const min2 = b.min + next.across;
    const max2 = b.max + next.across;
    if (!(from === b.from && to === b.to && from >= end && to > from && max >= min && max2 >= min2)) {
      lists.push(next);
      return;
    }
    bands.push({ from, to, min: min2 < min ? min2 : min, max: max2 > max ? max2 : max });
    end = to;
  }
  lists[lists.length - 1] = { bands, along: last.along, across: -0 };
}

/**
 * This function gives the records of the module for the children `parts`. Neighbor children with the same levels on an
 * axis have one record for that axis. Then each record holds the bands of one axis, in the order of the children. When
 * no children join, each child has one record with its two axes.
 */
export function shapeRecords(parts: readonly ShapePart[]): ShapeRecord[] {
  const rows: Levels[] = [];
  const columns: Levels[] = [];
  for (const { shape, x, y } of parts) {
    addLevels(rows, { bands: shape.rows, along: y, across: x });
    addLevels(columns, { bands: shape.columns, along: x, across: y });
  }
  if (rows.length + columns.length === 2 * parts.length) return parts.map(({ shape, x, y }) => ({ ox: x, oy: y, rows: shape.rows, cols: shape.columns }));
  return [
    ...rows.map((r) => ({ ox: r.across, oy: r.along, rows: r.bands, cols: [] })),
    ...columns.map((c) => ({ ox: c.along, oy: c.across, rows: [], cols: c.bands })),
  ];
}

/**
 * This function gives the shape of a linked node with the module. The records of the module are the levels of the
 * children. A node without children has the shape of its box, as in the code of ireko.
 */
export function vexLinkedShape(own: Size, parts: readonly ShapePart[]): Shape {
  if (parts.length === 0) return boxShape(own);
  // The module gives the shape of the node at each record. The first record has it.
  const value = at(nodeShape(shapeRecords(parts), { w: own.width, h: own.height, limit: MAX_BANDS }), 0);
  if ("vexError" in value) throw new RangeError("ireko: the shape of a node is not finite.");
  return { rows: value[0], columns: value[1] };
}
