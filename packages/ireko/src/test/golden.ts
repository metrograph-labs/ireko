/**
 * The golden files of the examples: the text that a layout has in `src/__golden__`. The tests of the entry `ireko` write
 * these files, and the tests of the entry `ireko/shapes` only read them.
 */
import type { Layout } from "../core/model.ts";

/** This function writes a layout as JSON, with numbers rounded to three decimals, so a golden file is short and stable. */
export function goldenJson(out: Layout): string {
  return `${JSON.stringify(out, (_key, value: unknown) => (typeof value === "number" ? Math.round(value * 1000) / 1000 || 0 : value), 2)}\n`;
}
