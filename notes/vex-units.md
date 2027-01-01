# The units of the engine on modules of the Vex compiler

The engine has 17 units: 6 strategies and their parts, 3 routers, and 8 passes and helpers. The aim is one Vex program
for each unit, and the module of that program in the entry `ireko`. Four units are there. The script
`node packages/ireko/scripts/vex-units.ts` reads this state from the source, and its test compares the table below.

| Unit | Code now | Next step |
|---|---|---|
| `measure` | `ireko` | None. The module is in each layout. |
| `place` | `ireko` | None. The module is in each layout. |
| `grid` | `ireko` | None. The module is in each layout. |
| `radial` | `ireko` | None. The module is in each layout. |
| `shape` | `ireko/shapes` | A smaller module. The decision D10 of `docs/REVIEW.md` keeps the hand code in `ireko`. |
| `tree` | `ireko/shapes` | A smaller module, after `shape`. The two modules together are larger than `shape` alone. |
| `layers` | `hand` | A smaller module. The program is in Vex. |
| `straight` | `hand` | A smaller module. The program is in Vex. The hand code is in `@mark1russell7/highways` since 2026-12-29, so the module goes there. |
| `orthogonal` | `hand` | A smaller module. The program is in Vex. The hand code is in `@mark1russell7/highways` since 2026-12-29, so the module goes there. |
| `avoid` | `hand` | A smaller module. The program is in Vex. The hand code is in `@mark1russell7/highways` since 2026-12-29, so the module goes there. |
| `audit` | `hand` | One program for the pass. Vex has three parts: `overlap`, `bounds` and `between`. |
| `route` | `hand` | One program for the pass. Vex has three parts: `direction`, `label` and `obstacles`. |
| `text` | `hand` | A program in Vex. Need 1 below. |
| `normalize` | `hand` | A program in Vex. Need 2 below. |
| `relax` | `hand` | A program in Vex. Need 3 below. |
| `force` | `hand` | After `relax`: this strategy only prepares the boxes and the springs for `relax`. |
| `side` | `hand` | A decision. This unit is one constant table with four entries and the corner of a block, one line for each side. A module is larger than that. |

## The room in the size budget

On 2027-01-01 the entry `ireko: layout` has 20,050 B and a limit of 20,300 B, so its room is 250 B. The numbers below
are the least growth of the entry with one more unit on its module. The variant removes the hand code of the unit, and it
has no code between the engine and the module. The real growth is larger, because the engine needs that code.

| Unit | Growth with the print of Vex | Growth with the print without input checks |
|---|---|---|
| `straight` | 509 B | 367 B |
| `orthogonal` | 582 B | 444 B |
| `layers` | 739 B | 670 B |
| `shape` | 1,148 B at the pin, 1,075 B at `0eb5339c`, each one with the join of equal levels | the print has no input checks |
| `avoid` | 2,853 B | 2,723 B |

No unit is in the room. The row `shape` is a read of 2027-01-01. The other rows are reads of Vex at `0bc7cd0c`, from
the time before the routers moved to `@mark1russell7/highways`. At that commit the growth of `shape` was 879 B, so its
print got larger after it. The prints of `layers` and `straight` are the same at `0eb5339c`.

To read the row `shape` again, print the modules of a checkout of Vex into this repository. Its script
`packages/pilots/scripts/module-bytes.ts` does this with the option `--write`. Then start `node scripts/shapes-size.ts`
in `packages/ireko`.

## The cuts that are known, for the unit `shape`

Each cut is a change of Vex, not of ireko. Each row has the cuts of the rows above it, and the prints are those of Vex at
`0eb5339c`. The script `node scripts/shape-cuts.ts <checkout of Vex>` in `packages/ireko` prints this table. The cuts 3, 4
and 5 are edits of the print by hand. The script compares each edited module with the print on 500 inputs with finite bands,
and the shapes are equal.

| Cut | Size of the entry | Over the limit |
|---|---|---|
| None: `shape` is on its module | 21,125 B | 825 B |
| 1. The prints of `measure` and `place` have no input checks (`input: "trust"`) | 20,918 B | 618 B |
| 2. One file has one copy of the helpers that the five prints share | 20,581 B | 281 B |
| 3. One function has the loop for the rows and for the columns | 20,571 B | 271 B |
| 4. The sort has one pass, and no second pass for the bands that are not finite | 20,538 B | 238 B |
| 5. The sort helper calls the sort of JavaScript | 20,347 B | 47 B |

So these five cuts together do not put `shape` in the budget. The other units need their own room after that. Cut 5 can
also make the module slower, and the speed gate has no run with it.

Cut 1 is ready for Vex: add `input: "trust"` to the rows `place` and `measure` of the table in
`packages/pilots/src/ireko-modules.ts`. It takes 207 B from the entry with no other change. All 396 tests of
`packages/ireko` passed with the two prints, and no golden file changed. Move the pin in the same step, because the
committed files then differ from the prints of Vex.

## What the count of 17 needs

The count is 4 of 17, and more prints of the same form do not give 17. This page changes no
unit, so the work on the units stays open. Three decisions come first:

1. The budget of the entry. With the known cuts, the first unit is over the limit by 47 B, and `layers` needs more bytes
   after it.
2. The place of `straight`, `orthogonal` and `avoid`. Their code is in `@mark1russell7/highways`, so a module of these
   units goes there. A count that reads only the files of ireko cannot see it. Without these units, the largest count is
   14.
3. The unit `side`. It is one constant table, so a module computes nothing. Keep it as a hand unit, or take it out of the
   list. Without `side` also, the largest count is 13.

## The needs of the compiler, with the smallest example of each

The answers below come from `emitModule` of Vex at `0bc7cd0c`.

### Need 1: a function of the caller, for `text`

The default of `fitText` is a program that Vex can print now. The program below gives the widest line and the count of
lines. On 4,999 labels it gave the bits of `estimateWidth`. The labels had line breaks, wide characters and surrogate pairs. Its
print has 1,228 B with gzip, and the room of the entry `ireko: all of the core` is less than 200 B.

```ts
// c is a code point, w the width of the line, best the widest line, n the count of lines.
fold(axes.list(app("codePoints", ref("label"))),
  { w: lit(0), best: lit(0), n: lit(1) },
  { w: when(isBreak, lit(0), add(v("w"), em)), best: when(isBreak, max(v("best"), multiply(v("w"), v("fs"))), v("best")), n: when(isBreak, add(v("n"), lit(1)), v("n")) },
  app("xy", max(v("best"), multiply(v("w"), v("fs"))), v("n")), undefined, ["c"]);
```

A caller can give its own function `widthOf`. A program has no call of a function of the caller:

```ts
app("widthOf", ref("label"), ref("size")); // the kinds of the values of "widthOf" do not decide its op
app("split", ref("label"), lit("\n"));     // the kinds of the values of "split" do not decide its op
```

A program can work without `split`, as the fold shows. With `widthOf`, the unit must keep its hand code for that option.

### Need 2: a field with an unknown kind, for `normalize`

The pass reads the input of a caller, so a field can have each kind. The smallest example reads the kind of one field:

```ts
emitModule(app("kind", ref("raw")), { schema: { fields: { raw: "any" }, vars: {} }, lists: "plain" });
// the schema gives "raw" the kind any, which needs the option "dispatch" at "run"
emitModule(app("kind", ref("raw")), { schema: { fields: { raw: "any" }, vars: {} }, lists: "plain", dispatch: "run" });
// the option "lists" at "plain" with the option "dispatch" at "run"
```

So a print with such a field cannot have plain lists, and each module of ireko has plain lists. The need is the kind
`any` for one field, only as the input of `kind`, in a print with plain lists.

### Need 3: a write in place, for `relax` and `force`

The relaxation moves one box at a time, and the next box reads the new place. The smallest example is a loop that
changes one item at each step:

```ts
fold(axes.list(app("fill", v("n"), lit(0))), { p: app("fill", v("n"), lit(1)) },
  { p: app("setNth", v("p"), v("i"), app("add", app("nth", v("p"), v("i")), app("nth", v("p"), lit(0)))) },
  v("p"), undefined, ["x", "i"]);
```

The print copies the full list at each step (`const o = l.slice()`), so one round of n boxes copies n² numbers. The hand
code writes into its array. The need is a write in place when no other expression reads the old list. The print of
`avoid` has the same copies.

### Need 4: a name for the module of `tree`

The module of `tree` is a file `tree.generated.ts`, and the other modules are files `.generated.js`. A tool that looks for
`.generated.js` does not find it. The need is one form of the name for all modules, in the table `IREKO_FILES` of Vex.

## The files of this folder

- `vex-modules-pin.workflow.patch` moves the pin of Vex in `ci.yml` from `5a2b53a4` to `0eb5339c`. It also has the two
  prints that change (`shape` and `tree`) and the change note. The entry `ireko/shapes` gets 152 B smaller. All 396
  tests of `packages/ireko` passed with the prints, and no golden file changed. A person who can change a workflow
  applies it with `git apply notes/vex-modules-pin.workflow.patch`. Apply it as one commit, because the job
  `Module bytes` compares the prints with the pin.
  Read the table of `Bench modules` on that pull request before the merge. An earlier print, of Vex at `0bc7cd0c`, took
  `shape-12` from 0.919 to 1.127 times the hand code on one Xeon 8573C, and the limit is 1.1. Vex changed the sort and the
  fold of the print after that. The print of this patch has no run of the bench.
