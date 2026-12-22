/**
 * The exact repulsion of the relaxation: each box repels each other box.
 *
 * The loop over the other boxes is a function of its own, for the speed of the first use in a process. V8 compiles a
 * small function after some calls, and keeps the result. The loop was a part of the long function `relaxForces` before.
 * Then V8 compiled only the loop, and it left the compiled code at the end of each box.
 */
import type { Repulsion } from "./relax-far.ts";
import { num } from "./typed.ts";

/**
 * This function makes the exact repulsion for the centers `xs` and `ys`.
 * `floor` is the square of the smallest distance, and `repulsion` is the strength between two boxes.
 */
export function pairField(xs: Float64Array, ys: Float64Array, floor: number, repulsion: number): Repulsion {
  const count = xs.length;
  return {
    build(): void {
      // The sum reads the centers of the boxes, so there is nothing to make.
    },
    sum(i: number, x: number, y: number, out: Float64Array): void {
      let fx = 0, fy = 0;
      for (let j = 0; j < count; j++) {
        if (i === j) continue;
        const dx = x - num(xs, j), dy = y - num(ys, j);
        const d2 = Math.max(floor, dx * dx + dy * dy);
        const f = repulsion / d2;
        const d = Math.sqrt(d2);
        fx += (dx / d) * f;
        fy += (dy / d) * f;
      }
      out[0] = fx;
      out[1] = fy;
    },
  };
}
