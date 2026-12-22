---
"ireko": patch
---

The strategy `force` has the new options `aspect` and `rounds`. `aspect` is the target for the width of the content divided by its height, for example the shape of a screen. The start grid then has that shape, and a short search of at most `rounds` layouts comes nearer to it. The margin between the children stays the same. The default 0 keeps each layout the same.
