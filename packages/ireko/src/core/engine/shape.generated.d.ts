/** The types of the module `shape.generated.js`, which the Vex compiler makes from the program of the shape of one linked node. */

/** The error of a run whose input does not keep the schema of the program. */
export declare class VexContractError extends Error {}

/** The value of a key where the program gives an error of Vex. */
export declare const VEX_ERROR: { readonly vexError: true };

/** One band, as the type `Band` of ireko. */
export interface VexBand {
  readonly from: number;
  readonly to: number;
  readonly min: number;
  readonly max: number;
}

/** One record of the program: a child, with its offset and its shape as two arrays of bands. */
export interface ShapeRecord {
  readonly ox: number;
  readonly oy: number;
  readonly rows: readonly VexBand[];
  readonly cols: readonly VexBand[];
}

/** The variables of a run: the box of the node and the largest number of bands on each axis. */
export interface ShapeVars {
  readonly w: number;
  readonly h: number;
  readonly limit: number;
}

/**
 * This function gives the shape of the node at each record: the list of its rows and the list of its columns.
 * It gives `VEX_ERROR` where the program gives an error of Vex.
 */
export declare function nodeShape(records: readonly ShapeRecord[], vars: ShapeVars): readonly (readonly [rows: readonly VexBand[], columns: readonly VexBand[]] | typeof VEX_ERROR)[];
