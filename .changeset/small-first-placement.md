---
"ireko": patch
---

`relaxForces` and the strategy `force` are faster for the first small picture in a new process. Each layout stays the same, bit for bit. Version 0.2.5 made the first use slower at 100 boxes or fewer. The cause was one long function that operates one time: V8 compiled only its inner loop, and left the compiled code after each box. In this version, the loop is a function of its own, so V8 compiles it one time and keeps it.
