# Signal forms: the cost of one edit grows with the number of fields

Writing one field of a signal form costs time proportional to the number of fields in the form. The same edit with
reactive forms barely depends on it.

Angular 22.3.2.

## Run it

```sh
npm install
npm start          # development build, http://localhost:4200: choose the number of fields and press "Run"
npm run build      # production build in dist/
npm run graph 500  # the fan-out below, with Angular's signal primitives only, in Node
```

On StackBlitz: `https://stackblitz.com/github/alykamb/angular-signal-forms-edit-cost` (development build).

Also available in the page: `?auto=500` runs the 500-field case on load, `runRepro(500)` in the console returns the
numbers, `probeFanOut(500)` counts how many of 500 fields have a dirty state after one write.

## See it

At the top of the page, type in any of the 30 fields.

- **Example 1, one `form()`.** Every field flashes, each field's counter goes up, and the line below says "30 of 30
  fields dirty". The table lists the signals of the fields that your edit marked dirty: `value()`, `errors()`,
  `touched()`, `disabled()` and the others, for all 30 fields.
- **Example 2, independent signals.** Only the field you typed in is marked dirty.

"Dirty" is the signal graph's mark for "may have changed, find out later". The value of the other fields does not
change and they are not touched in the form sense (`touched()` only changes on a blur): they are only polled and found
unchanged. That is the cost measured below.

## What it measures

Every case renders N text inputs, then writes 20 different values, one field at a time, calling
`ApplicationRef.tick()` after each write. Only the write and the tick are timed. The page shows the median of 7 runs.

| Case | Binding |
| --- | --- |
| Reactive forms | `<reactive-field [control]>`, with `[formControl]` inside |
| Signal forms, a component per field | `<signal-field [field]>`, with `[formField]` inside |
| Signal forms, directly in the `@for` | `<input [formField]="tree[key]">` in the `@for` |

## Result

Chromium, Apple silicon, production build, milliseconds for the 20 edits:

| Fields | Reactive forms | Signal forms, component per field | Signal forms, directly in the `@for` |
| --- | --- | --- | --- |
| 100 | 1.2 | 10.0 | 12.0 |
| 500 | 3.9 | 34.6 | 46.4 |
| 1500 | 11.8 | 89.3 | 126.4 |

Absolute numbers move 20–50% between runs on a laptop, and the 100-field row the most (the "directly in the `@for`"
case measured 12 to 22 ms in different runs). The ratios at 500 and 1500 fields do not. Initialisation goes the other way: reactive
forms need about 680 ms for 1500 fields, signal forms about 25 ms.

## Where the time goes

Two separate things, both visible in the source of 22.3.2 (and on `main`).

**1. `@angular/forms`.** `deepSignal` (`packages/forms/signals/src/util/deep_signal.ts`) makes the value of each child
`computed(() => source()[prop()])`, and the children map of a parent is a `linkedSignal` over the same value
(`FieldNodeStructure.createChildrenMap`). A write to one field marks the value of every sibling dirty and everything
that reads them: the state signals that `[formField]` reads, and the template of each field. They are then polled and
found unchanged. After one write in a 500-field form, `probeFanOut(500)` finds 500 of 500 fields dirty for every state
(`value`, `errors`, `invalid`, `touched`, ...).

`npm run graph` shows only this, without views:

```
child value = computed(() => parent()[key])   500 fields: 0.314 ms/edit, 500 consumers dirty per edit
independent signal per field                  500 fields: 0.007 ms/edit,   1 consumers dirty per edit
```

**2. `@angular/core`.** `viewShouldHaveReactiveConsumer`
(`packages/core/src/render3/reactive_lview_consumer.ts`) returns `false` for embedded views, so the signals that a row
of an `@for` reads are tracked by the consumer of its component. When one changes, the component is refreshed and
`refreshView` refreshes all its embedded views in global mode. In the "directly in the `@for`" case, one write runs the
control update of all 500 inputs. This is the current design (#52476), and the third column is the one it affects:
with a component per field each field has a consumer of its own.

The two are independent. Fixing only the first leaves the third column slow; fixing only the second leaves the second.
