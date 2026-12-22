---
"ireko": minor
---

The strategy `layers` has lanes. The option `lanes` names a field of the data of each child, and `laneOrder` gives the order of the lanes. The layers stay the layers of all children, so an edge between two lanes also goes forward. Each lane has a header, `Layout.lanes` gives the lanes, and `toSVG` and the live renderers draw them.

An option schema can have the new type `text`. Code that examines each type of an `OptionSpec` gets one more type.
