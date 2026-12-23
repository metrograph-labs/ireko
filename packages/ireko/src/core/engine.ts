/**
 * The default engine: the built-in strategies, the built-in routers and the code of ireko for the shapes. The file
 * `engine/make.ts` has the engine itself.
 */
import { makeEngine, type Engine, type EngineConfig } from "./engine/make.ts";
import { handLinkedShape } from "./engine/shape.ts";
import type { Layout, LayoutInput, LayoutOptions } from "./model.ts";
import type { Router } from "./router.ts";
import { orthogonal, straight } from "./routers.ts";
import { avoid } from "./avoid.ts";
import { grid } from "./strategies/grid.ts";
import { radial } from "./strategies/radial.ts";
import { tree } from "./strategies/tree.ts";
import { layers } from "./strategies/layers.ts";
import { columns } from "./strategies/columns.ts";
import type { AnyStrategy } from "./strategy.ts";

export { defaultLimits, type Engine, type EngineConfig } from "./engine/make.ts";
export type { Limits } from "./engine/types.ts";

/** The built-in strategies. */
export const builtinStrategies: readonly AnyStrategy[] = [grid, radial, tree, layers, columns];
/** The built-in routers. */
export const builtinRouters: readonly Router[] = [straight, orthogonal, avoid];

/** This function makes an engine with the built-in strategies and routers, and the items of `config`. */
export function createEngine(config: EngineConfig = {}): Engine {
  return makeEngine({
    ...config,
    strategies: [...builtinStrategies, ...(config.strategies ?? [])],
    routers: [...builtinRouters, ...(config.routers ?? [])],
    linkedShape: config.linkedShape ?? handLinkedShape,
  });
}

const defaultEngine: Engine = createEngine();

/** This function gives the layout of `input` with the default engine. */
export function layout(input: LayoutInput, options?: LayoutOptions): Layout {
  return defaultEngine.layout(input, options);
}
