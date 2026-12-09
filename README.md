# Signal forms: edit cost in a large form

A small Angular 22.3.2 reproduction for investigating whether the cost of editing one field in a signal form
grows with the number of fields. It compares **one signal form** with **one reactive form**, using the same
number of text inputs and the same component structure.

The app is the reproduction, not a synthetic signal-graph simulation. Type into the actual inputs and profile
the normal Angular input/rendering path.

## Run

```sh
npm install
npm start             # development, http://localhost:4200
npm run start:prod    # production, http://localhost:4200 — use this for profiling
npm run build         # production files in dist/repro/browser/
```

StackBlitz: `https://stackblitz.com/github/alykamb/angular-signal-forms-edit-cost` (development build).

## Reproduce

1. Select **Signal forms** and **100** fields. Only the selected example is mounted.
2. Type a few characters in the last field to warm up the edit path.
3. Open the browser's Performance panel. Record while typing more characters into that same field.
4. Repeat with **500** and **1500** fields, then repeat with **Reactive forms**.
5. Compare **CPU work per input event** as the field count increases. Exclude initial rendering and field-count
   changes. Do not compare the wall-clock gaps between keystrokes.

The **Append to last field** button provides a second, ordinary application interaction. It reads and updates
only the last field via `field().value.update(...)` or `control.setValue(...)`. This is a programmatic update,
not the same path as native typing; profile the two paths separately. Both use Angular's normal scheduler.
Changing the form type or field count resets the values.

A useful result is the trend in edit cost as the number of fields grows, not an absolute ratio from one run.
Repeat recordings, alternate form types, and compare like-for-like builds. Development mode includes extra
checks; use production for performance conclusions.

## The relevant code

| File | Responsibility |
| --- | --- |
| `src/app/app.ts` / `app.html` | Page shell and reproduction instructions |
| `src/app/form-comparison/` | Form type and field-count selection; mounts only the selected example |
| `src/app/signal-form/signal-form.ts` / `.html` | One `signal<Record<string, string>>`, one `form(model)`, stable field references |
| `src/app/signal-form/signal-field.ts` / `.html` | `OnPush` field wrapper with `<input [formField]="field()" />` |
| `src/app/reactive-form/reactive-form.ts` / `.html` | Equivalent `FormGroup` and `FormControl`s |
| `src/app/reactive-form/reactive-field.ts` / `.html` | Matching `OnPush` wrapper with `<input [formControl]="control()" />` |
| `src/app/diagnostic/` | Optional, lazy-loaded dirty-mark diagnostic. Not part of the measured form |

Each Angular component has a separate template. The form templates iterate stable references, rather than
reading the whole model or aggregate form state. Stable tracking preserves the existing `@for` rows. Native
input events can still cause Angular to check ancestor views; there is no custom attempt to suppress that
normal behavior. Both examples have labels and identical layout.

## Why this is ordinary Angular

The measured form (everything outside `src/app/diagnostic/`):

- Declarative components, required inputs, `ngOnChanges`, and `OnPush` change detection.
- Public `signal()`, `form()`, `[formField]`, `FormGroup`, and `[formControl]` interfaces.
- Real native input events; Angular schedules change detection and rendering itself.
- No `ApplicationRef.tick()`, `detectChanges()`, dynamic component creation, custom injector, or manual scheduler.
- No signal primitives, custom watchers, extra effects, or subscriptions.
- No aggregate-value display, validators, per-edit counters, animations, or hidden comparison form doing extra work.

The old in-page timing harness, console hooks (`runRepro`, `probeFanOut`), `?auto=`, and the synthetic `graph.mjs`
have been removed. Previous timing numbers were collected with manual ticks and are not results for this
reproduction.

## Optional diagnostic: dirty marks

Tick **Show the dirty-mark diagnostic** to see which fields' signals one change marks dirty. It is off by default,
loaded on demand (a separate chunk), and destroyed when turned off. Keep it off while profiling.

| Panel | What it shows |
| --- | --- |
| One `form()` over 30 fields | One keystroke flashes all 30 fields. A blur only flashes the field that was left. |
| 30 separate `form()`s of one field | One keystroke flashes only the typed field. Same inputs, no shared parent model. |

The second panel is the control: the same `<input [formField]>` and the same watching, but no shared model, so
the difference comes from the shared parent and not from the inputs or the diagnostic.

What a flash means: the field's signal was **marked dirty**, because something it depends on may have changed.
Angular finds out later, by polling, that the value did not. It does not mean the value, `dirty()` or `touched()`
changed, or that the input was re-rendered. The diagnostic shows that the fan-out exists, not what it costs: the
timing above and a Performance trace answer that.

How it stays honest, and what it cannot avoid:

- It watches only the signals that `<input [formField]>` reads for every bound field (`bound-states.ts`), so it
  adds no consumer for a state the input does not already read. It still adds one watch per field, which is why it
  is kept out of the measured form.
- Angular has no public way to observe a mark: `effect()` and `computed()` check for a real change first and stay
  silent. `dirty-watch.ts` therefore uses `createWatch` from `@angular/core/primitives/signals`. This is the only
  use of a signal primitive in the project, and the only part that may break with an Angular update.
- Binding the inputs marks the fields while the form is set up. Counting starts after the first render settles, so
  the counts only show changes made after that.

## What the issue is — and is not

The suspected issue is **edit cost that scales with the size of a single shared form**, even when only one
field is edited and the form's parent template does not read the model.

Angular's signal-form implementation derives child values from a shared parent model. Changing a property
replaces that parent object. This can invalidate sibling dependencies even when their eventual values are
unchanged. Copying the parent object and maintaining its child structure can also contribute work; this
reproduction does not attribute all edit time to invalidation. A browser profile is needed to identify the
actual hot paths and distinguish model updates, signal polling, form bookkeeping, and rendering.

Invalidated signal-graph nodes are not the same as changed values or changed form `dirty()` / `touched()`
state. Invalidation alone is expected in a push-pull signal graph, not proof of a bug. The page deliberately
does not claim that every sibling is re-rendered or that every form-state signal changes.

Reactive forms are a comparison, not a constant-time guarantee: a `FormGroup` also performs aggregate work
when a child changes. Neither example disables that work or adds special options to exaggerate a difference.

## Optional external CPU sampling

With `npm run start:prod` running, use another terminal:

```sh
npm run profile
# Different address: REPRO_URL=http://127.0.0.1:4301 npm run profile
```

This Playwright script types real keys into the last field and reads Chrome's renderer CPU metrics through
its debugging protocol. It warms up typing, takes the median of three samples, and alternates form types.
It does not import Angular internals, add app consumers, or force change detection. Run it alone, without
other tests or profiling tools competing for CPU.

`task ms/edit` includes event processing, script, layout, and other renderer work; `script ms/edit` is a
subset. Neither is a precise measurement of Angular-only work or input-to-paint latency. Use them to check
the trend, then use a Performance trace for attribution. The script does not set pass/fail thresholds.

## Browser regression checks

```sh
npx playwright install chromium     # once, if Chromium is not already installed
npm run test:e2e                    # starts its own development server on port 4300
E2E_CONFIGURATION=production npm run test:e2e
```

The checks type through the browser's keyboard pipeline at all three field counts, verify that only the
edited values change, verify programmatic updates read the typed model value, exercise resets and switching,
and check for console errors and horizontal overflow. They do not add instrumentation to the Angular app or
assert machine-dependent performance thresholds. Performance still needs the production profiling steps above.
