# Changelog

This file records the changes to `ireko` in each version. The release workflow copies the section of a version into its GitHub release.

## Versions

`ireko` uses semantic versioning. Before version 1.0.0, these rules apply:

- A minor version (`0.2.0`) can change the API in a way that is not compatible. Its section here tells you what to change.
- A patch version (`0.1.3`) corrects errors, or adds a feature that is compatible, for example a new strategy or a new export. It does not remove or change an existing API.
- The layout of an input can change in a minor version, for example when a strategy gets better. A patch version keeps each existing layout the same, except to correct an overlap or another defect.

A prerelease version (`0.2.0-beta.1`) goes to the npm tag `next`. Each other version goes to `latest`.

## 0.4.4

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.4.3

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.4.2

### Patch Changes

- 7dba559: The entry `ireko/shapes` joins the bands of children with the same levels before it calls the module of the shapes. A node with many children side by side needs less time. A node whose children all have different levels needs approximately 15 percent more time for its shape. The full layouts of the bench need the same time. The layouts have the same bits as before.
  
  The strategies and the passes share helpers that they had two times, so the two entries do not get larger.
  
  PATCH: the public API does not change.

## 0.4.1

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.4.0

### Minor Changes

- d619328: The built-in routers `straight`, `orthogonal` and `avoid` come from `@mark1russell7/highways`, and ireko has no routing code of its own.
  
  - `@mark1russell7/highways` is a runtime dependency. Before, the package had none.
  - The names, the options and the types stay. `straight` and `orthogonal` give the same routes as before.
  - `avoid` gives routes of the same cost: the length, and 40 pixels for each bend. When two routes have an equal cost, an edge can take the other one: 21 of 2269 edges in the comparison.

## 0.3.5

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.3.4

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.3.3

### Patch Changes

- Release the files that the current dependencies build. The shipped files differed from npm at the same version, and no code of the package changed (a dependency or tool update).

## 0.3.2

### Patch Changes

- a585e41: The entry `ireko/shapes` uses a Vex module for the strategy `tree`, and its layouts have the same bits as before.
  
  - The entry does not carry the hand code of the strategy `tree` or of the shapes. Its size limit does not change.
  - The modules of the shapes and of the strategies are smaller. The shapes module now reads and gives plain arrays of bands.
  - The shape of a node with more than 32 children takes less time, because the module sorts its bands with a merge.
  - An error of the tree module is an offset that is not finite, so the engine uses the grid, as for the hand code.
  
  PATCH: the public API does not change.

## 0.3.1

### Patch Changes

- de576e4: The package comes from a build with newer versions of the build tools. Its API does not change.

## 0.3.0

### Minor Changes

- 5695104: The strategy `layers` has lanes. The option `lanes` names a field of the data of each child, and `laneOrder` gives the order of the lanes. The layers stay the layers of all children, so an edge between two lanes also goes forward. Each lane has a header, `Layout.lanes` gives the lanes, and `toSVG` and the live renderers draw them.
  
  An option schema can have the new type `text`. Code that examines each type of an `OptionSpec` gets one more type.

### Patch Changes

- 4b0d118: The strategy `force` has the new options `aspect` and `rounds`. `aspect` is the target for the width of the content divided by its height, for example the shape of a screen. The start grid then has that shape, and a short search of at most `rounds` layouts comes nearer to it. The margin between the children stays the same. The default 0 keeps each layout the same.
- 2bb091c: An edge between two nested containers now goes around the other boxes with the option `graphRouter` and a router of `@mark1russell7/highways`. Before, these routers found no container that holds the two ends, so they drew a line through the boxes. The engine now gives the router one frame that holds all the boxes when an edge joins boxes of two containers. The nested root is the frame. Without a nested root, the frame is a box around all the boxes. An input with no such edge gives the router the same nodes as before.
- 4b0d118: `relaxForces` and the strategy `force` are faster for the first small picture in a new process. Each layout stays the same, bit for bit. Version 0.2.5 made the first use slower at 100 boxes or fewer. The cause was one long function that operates one time: V8 compiled only its inner loop, and left the compiled code after each box. In this version, the loop is a function of its own, so V8 compiles it one time and keeps it.
- 5695104: The new entry `ireko/strategy-catalog` gives each strategy, each router and each option as data, and the file `ireko/strategy-catalog.json` holds the same data with the version. A chooser shows them with no code for each strategy. `CONTROL_MAX` gives the end of a control for each option with no largest value.

## 0.2.11

### Patch Changes

- 7f8da3f: The strategy `force` has the new option `start`. With `order`, the start grid takes the children in their order, from the top left. The default `id` keeps the order of the identifiers.

## 0.2.10

### Patch Changes

- aedbaf1: The new strategy `columns` puts each child in the shortest column. With the column count 0, it picks the count that gives the shape nearest to the option `shape`.

## 0.2.9

An automated dependency update changes the shipped files, so this PATCH ships them.

## 0.2.8

This version is a patch with no code change. The repository moved to metrograph-labs. The fields `repository`, `homepage` and `bugs` of `package.json` and the links of the README name the new repository.

## 0.2.7

This version is a patch. It adds the option `graphRouter` of `layout`. A graph router routes all edges together, with all boxes in view. Without the option, each layout stays the same.

- The new option `graphRouter` takes an object with a `route` function. The function gets all boxes and all edges, and gives a route for each edge. The router `cornersRouter` of `@mark1russell7/highways` has this shape. ireko has no dependency on highways.
- The new types `GraphRouter`, `GraphRouterInput`, `GraphRouterResult`, `GraphNode`, `GraphEdge`, `GraphBox` and `GraphRoute` tell the shape.
- The graph router operates after the router of the option `router`. Its routes replace the first routes, and the `bounds` grow to hold them.
- The obstacles are all boxes, also the containers. A root in the nested mode is not an obstacle. An edge between a container and a box inside it keeps its first route.
- A route that goes through a box gives the new warning `EDGE_THROUGH_BOX`, with the boxes in its `detail`. The ends of the edge and the containers that hold an end do not count.
- A graph router that throws, or a missing or bad route, gives `ROUTER_FAILED`. Then the edge keeps its first route.
- The gzip size of `layout` goes from 18.05 kB to 18.57 kB. The size limits of the entries that hold the engine go up by 0.5 kB.

## 0.2.6

This version is a patch. It adds arrowheads and solid extra edges to the SVG export. It also gives `fitText` and the SVG export labels with more than one line.

- The new option `arrows` of `toSVG` gives each edge an arrowhead at its target. The default is false.
- The arrowhead has the color of its edge: the color `edge` of the theme, or `extraEdge` for an extra edge.
- The new option `dashes` of `toSVG` draws the extra edges with solid lines when it is false. The default is true, and the extra edges have dashes, as in 0.2.5.
- A label with line breaks (`\n`) has one line for each part. `fitText` makes the box as wide as the widest line, and as high as all the lines.
- `toSVG` draws each line of such a label at the center of the box, with the line height of `fitText`.
- In 0.2.5, `fitText` measured such a label as one line, and `toSVG` drew it on one line. A label with no line break gets the same box and the same SVG as in 0.2.5.
- The live renderers `mountSvg`, `mountDom` and `mountCanvas` draw each label on one line, as before.

## 0.2.5

This version is a patch. It makes `relaxForces` faster for 200 boxes or more, and it adds the option `theta` to `relaxForces` and to the strategy `force`. With the default of the option, each layout stays the same.

- `relaxForces` keeps the positions in typed lists of numbers, and the separation passes find the near boxes with a grid. The positions are the positions of 0.2.4, bit for bit. A test compares the function with the steps of 0.2.4 on random inputs.
- The new option `theta` is a number from 0 to `MAX_THETA`, which is 1. The default is 0. Then the repulsion reads each pair of boxes, as in 0.2.4, and its time grows with the square of the number of boxes.
- With a `theta` of more than 0, a far group of boxes repels a box as one box. This is the method of Barnes and Hut. The time of the repulsion then grows approximately as the number of boxes times its logarithm. A usual value is 0.9.
- With a `theta` of more than 0, the positions are near the positions of a `theta` of 0, but they are not the same. No two boxes are nearer than the margin, as before.
- The layout schema of the strategy `force` has the field `theta`, and the builder `force` accepts it. `ireko/strategies/force` exports the constant `MAX_THETA`.
- `theta` is a field of the types `RelaxOptions` and `ForceOptions`. `relaxForces`, a layout document and the builder use the default, so they need no change. Code that makes a full value of one of these types by hand must add `theta: 0`.
- The gzip size of `ireko/strategies/force` goes from 2.75 kB to 4.50 kB, and its size limit goes from 3.2 kB to 4.7 kB. The size of each other entry does not change.
- The new workflow `bench-relax.yml` measures `relaxForces` against 0.2.4 on pictures of 50 to 1600 boxes, each arm in a fresh process. It fails when the default gives a different position.
- The first job of the workflow measured 7 rounds on an AMD EPYC 7763 with Node.js 24.22. Each number below is the median time divided by the median time of 0.2.4.
- With the default, the number is 0.94 at 200 boxes, 0.86 at 400 boxes, 0.76 at 800 boxes and 0.73 at 1600 boxes.
- With a `theta` of 0.9, the number is 0.69 at 200 boxes, 0.49 at 400 boxes, 0.28 at 800 boxes and 0.18 at 1600 boxes.
- At 100 boxes or fewer, the first use in a new process is slower than 0.2.4. It adds approximately 10 ms at 50 boxes (34 ms before) and 5 ms at 100 boxes (65 ms before).
- The build bundles `@mark1russell7/text` 0.0.15 (before, 0.0.5). The bundled code is the same. Thus only the files of `ireko/strategies/force` are different from 0.2.4.

Runtime dependencies: no change against `0.2.4` (none). `@mark1russell7/text` `^0.0.15` is a dev dependency, and the build bundles it.

## 0.2.4

This version is a patch. It changes no export, no type and no layout. Its change is inside the build of `ireko/svg`.

- The source map of `ireko/svg` names the bundled `@mark1russell7/text` by its path in `node_modules`. Before, the path was in the pnpm store, and that path contains the version of the package. Thus each update of the dev dependency changed a shipped file, also when the code was the same.
- The smoke test of the tarball fails when a source map names a path in the pnpm store.

Runtime dependencies: no change against `0.2.3` (none).

## 0.2.3

This version is a patch. It changes no export, no type and no layout. Its change is inside the build of `ireko/svg`.

- The build bundles `@mark1russell7/text` 0.0.5 (before, 0.0.2). The escape of the text of an SVG is the same, but the source map of the bundle changes.

Runtime dependencies: no change against `0.2.2` (none). `@mark1russell7/text` `^0.0.5` is a dev dependency, and the build bundles it.

## 0.2.2

This version is a patch. It changes no export, no type and no layout. Its change is inside the build of `ireko/svg`.

- The escape of the text of an SVG comes from `escapeAttribute` of `@mark1russell7/text`, the home of the escape functions. The build bundles it.
- The SVG output is the same: `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&#39;` in place of the five characters.

Runtime dependencies: no change against `0.2.1` (none). `@mark1russell7/text` `^0.0.2` is a dev dependency, and the build bundles it.

## 0.2.1

This version is a patch. It corrects an error, and it adds the issue code `NON_FINITE`. Each layout of finite numbers stays the same.

- Each size of a node was valid, but a sum of very large sizes can overflow. Then `layout` threw a `RangeError`, also without the strict mode. Version 0.1.3 and later had this error.
- In this version, `layout` does not throw for it. It gives the finding `NON_FINITE` with the severity `error`. The `detail` has the field and the phase.
- The engine uses a finite value in its place. It is 0 for a position, the size of the node for its box, and 1 for a scale.
- When the grid fallback cannot arrange the children, each child goes to the origin of the node.
- The union of two far boxes can be wider than the largest number. Then the value of `bounds` is 0, with a `NON_FINITE` finding without a node.
- Thus each number of a layout is finite. With `strict: true`, `layout` throws an `IrekoError` for this finding, as for each other error.
- The check adds approximately 0.33 kB gzip to each entry with `layout`. The gzip size of `layout` goes from 17.72 kB to 18.05 kB. The size limits of `layout`, the core, `ireko/shapes`, `ireko/react` and `ireko/xyflow` go up by 0.4 kB.

## 0.2.0

This version is a minor version. It changes no API. The layout of a graph with crossed edges in the strategy `layers` can change.

- A long edge in the strategy `layers` gets a virtual node in each layer between its ends. Thus the barycenter ordering also counts the long edges.
- The ordering counts the crossings after each pass, and it keeps the order with the fewest crossings. Thus a pass does not make the order worse.
- Each example of the gallery keeps its layout: the golden files do not change.
- A dependency map of 250 boxes and 293 edges had 3710 crossings of its routed edges with 0.1.5. With 0.2.0, it has 2010.
- The crossing reduction adds approximately 0.4 kB gzip to each entry with the strategy `layers`. The gzip size of `layout` goes from 17.34 kB to 17.72 kB. The size limits of `layout`, the core, `ireko/shapes`, `ireko/react` and `ireko/xyflow` go up by 0.3 kB to 0.5 kB.

## 0.1.5

This version is a patch. It changes no API, and each layout stays the same.

- The five generated modules (`measure`, `place`, `shape`, `grid` and `radial`) come from one commit of Vex. The new CI job `bytes` holds each file equal to its print.
- Old and new files gave the same values on 128,508 calls, with 0 differences. The calls include each side of 256 children, up to 9,000 children.
- The `radial` strategy takes 11 % to 12 % less time for a layout of 1,111 or 11,111 nodes. One call takes 37 % less time at 12 children, 52 % less at 200 and 6 % less at 1,000.
- One call of `grid` takes 3 % to 5 % less time, but a full layout shows no change. The time of `measure`, `place` and `shape` stays inside the check that compares a file with a copy of itself.
- The gzip size of `layout` goes from 17,095 B to 17,337 B in `ireko`, and from 18,986 B to 19,229 B in `ireko/shapes`.
- The size limits do not change.

## 0.1.4

- The new subpath `ireko/shapes` exports `layout`. It gives the same layout as `ireko`, to the bit, and it gets the shapes of linked nodes from a module of the Vex compiler.
- The new option `linkedShape` of `createEngine` sets the code that gives the shape of a linked node. The default is the code of ireko, so a layout of `ireko` does not change. The option and the types `LinkedShape` and `ShapePart` are `@beta`.

## 0.1.3

- The new opt-in strategy `force`, from the new subpath `ireko/strategies/force`, arranges the children with a force-directed relaxation. Register it with `createEngine({ strategies: [forceStrategy] })`. `layout` and the built-in strategies do not change, so a caller that does not import the subpath does not pay for it. The children repel each other, and each edge between two children is a spring. The start is a grid in the order of the identifiers, so the result does not depend on the order of the children. The builder `force` makes a node with this strategy.
- The subpath also exports the builder `force` and the function `relaxForces`. `relaxForces` relaxes boxes that have positions. It is pure and deterministic. A fixed box does not move. After the relaxation, no two boxes are nearer than the margin.
- Each constant of the relaxation is an option with a default: `minDistance`, `centering`, `maxStep` and `separationPasses`. A strength above `MAX_SPRING_STRENGTH` (0.5), or a size or an option that is not a finite number of 0 or more, gives a `RangeError`. The strategy option `strength` has the same limit.
- The finding `UNKNOWN_LAYOUT` tells you to give the strategy to `createEngine`. For `force`, it names the subpath.
- The layouts of the other strategies do not change.

## 0.1.2

- The live renderers `mountSvg` and `mountDom` keep the paint order of `mountCanvas`. Before, a node that became a container around other containers painted above them. The loop of the home page showed this.
- `LayoutView` keeps the selection when its renderer or its theme changes. Before, the new renderer had no selection until `selected` changed.
- A `size` of `null` gives the finding `INVALID_SIZE`, and a `null` or `undefined` item of `edges` gives `UNKNOWN_EDGE_END`. Before, the engine threw a `TypeError`.
- The layouts do not change.

## 0.1.1

- The strategy `radial` uses a module that the Vex compiler makes from a Vex program. The module gives the offset of each child. It also finds the radius of a full ring.
- The layouts do not change. The 213 tests and the golden SVG files pass.
- The source of the module is in `ireko`, so `ireko` still has no runtime dependencies.

## 0.1.0

The first version. It needs Node.js 22.12 or later, or a current browser. It is ESM only, and it has no runtime dependencies.

<!-- This section tells what 0.1.0 contains. No earlier version is on npm. The project had the name Jqy before, and Jqy was never on npm. -->

- **The engine.** `layout(input, options)` and `createEngine(config)` give boxes with absolute positions, routed edges, the bounds and the findings of an audit. The output is plain data, and the same input gives the same output.
- **Two passes.** The measure pass goes from the leaves up, and the place pass goes from the root down. Thus a strategy knows the size of each child subtree, and no two subtrees overlap. The engine uses loops, not recursion, so a deep tree does not overflow the stack.
- **A strategy and a mode for each node.** The strategy `grid` puts the children in rows and columns, and `radial` puts them on a ring or an arc. The mode `linked` puts the children around the node, with edges. The mode `nested` puts them inside the box of the node.
- **Two more strategies.** `tree` packs the subtrees of a row by their shapes, so a small subtree fits under the edge of a large one (a tidy tree). `layers` puts the children in layers in the direction of the edges between them (a flowchart).
- **Fit.** A nested container with a size grows (`grow`), makes its content smaller (`scale`), or cuts it at its edge (`clip`).
- **Routers.** `straight`, `orthogonal` and `avoid`. The router `avoid` goes around the other boxes. A tree edge goes in the direction of the strategy of its parent, so the orthogonal router draws the edges of an organization chart. Each edge can have a label.
- **The audit.** Each layout examines itself, and gives findings for overlaps, boxes outside their container, bad options, unknown strategies, limits and failed strategies or routers. With `strict: true`, the engine throws an `IrekoError` for each error.
- **Label sizes.** `fitText()` gives a `measure` function: each box fits its label. Its default width is an estimate that needs no font engine. `widthOfCanvas()` from `ireko/render` gives exact widths in a browser.
- **Extension points.** `defineStrategy`, `defineRouter` and `createEngine({ strategies, routers })`. A strategy can ask for the shapes of the subtrees (`shapes: true`), and it gets the edges between its children. A router can ask for the boxes near each edge (`obstacles: true`). An option schema for each strategy gives the defaults, the checks and the controls of the playground.
- **The builder.** `grid`, `radial`, `tree`, `layers`, `grid.nested` and `builder<O>(type)` make an input in TypeScript.
- **The text language** (`ireko/text`). `parse` gives an input or the place of the first syntax error. `print` writes the canonical text.
- **The renderers.** `toSVG` and `mountSvg` (`ireko/svg`), `mountDom` (`ireko/dom`) and `mountCanvas` (`ireko/canvas`). The live renderers have pan, zoom, selection, picking and an animation from one layout to the next. `ireko/render` has the themes and the viewport.
- **React** (`ireko/react`). `useLayout`, `LayoutSvg` (static, for server rendering) and `LayoutView` (a live renderer).
- **React Flow** (`ireko/xyflow`). `layoutFlow` gives positions to the nodes of a flow and sizes to its groups (sub-flows). `toXYFlow`, `PolylineEdge` and `GroupNode` draw a layout in React Flow 12.
- **Examples** (`ireko/examples`). Sixteen inputs, the same as the gallery of the site.
