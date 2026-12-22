---
"ireko": patch
---

An edge between two nested containers now goes around the other boxes with the option `graphRouter` and a router of `@mark1russell7/highways`. Before, these routers found no container that holds the two ends, so they drew a line through the boxes. The engine now gives the router one frame that holds all the boxes when an edge joins boxes of two containers. The nested root is the frame. Without a nested root, the frame is a box around all the boxes. An input with no such edge gives the router the same nodes as before.
