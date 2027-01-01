---
"ireko": patch
---

The entry `ireko/shapes` joins the bands of children with the same levels before it calls the module of the shapes. A node with many children side by side needs less time. A node whose children all have different levels needs approximately 15 percent more time for its shape. The full layouts of the bench need the same time. The layouts have the same bits as before.

The strategies and the passes share helpers that they had two times, so the two entries do not get larger.

PATCH: the public API does not change.
