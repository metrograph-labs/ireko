---
"ireko": patch
---

The entry `ireko/shapes` uses a Vex module for the strategy `tree`, and its layouts have the same bits as before.

- The entry does not carry the hand code of the strategy `tree` or of the shapes. Its size limit does not change.
- The modules of the shapes and of the strategies are smaller. The shapes module now reads and gives plain arrays of bands.
- The shape of a node with more than 32 children takes less time, because the module sorts its bands with a merge.
- An error of the tree module is an offset that is not finite, so the engine uses the grid, as for the hand code.

PATCH: the public API does not change.
