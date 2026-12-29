---
"ireko": minor
---

The built-in routers `straight`, `orthogonal` and `avoid` come from `@mark1russell7/highways`, and ireko has no routing code of its own.

- `@mark1russell7/highways` is a runtime dependency. Before, the package had none.
- The names, the options and the types stay. `straight` and `orthogonal` give the same routes as before.
- `avoid` gives routes of the same cost: the length, and 40 pixels for each bend. When two routes have an equal cost, an edge can take the other one: 21 of 2269 edges in the comparison.
