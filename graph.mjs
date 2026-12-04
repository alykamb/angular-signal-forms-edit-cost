import { createComputed, createSignal, createWatch, SIGNAL } from '@angular/core/primitives/signals';

const FIELD_STATES = 16;
const EDITS = 2000;
const WARMUP_EDITS = 200;
const EDITED_FIELDS = 50;
const fieldCount = Number(process.argv[2] ?? 500);

if (!Number.isInteger(fieldCount) || fieldCount < 1) {
    console.error(`Usage: npm run graph <number of fields, a positive integer>, got "${process.argv[2]}"`);
    process.exit(1);
}

const editedFields = Math.min(EDITED_FIELDS, fieldCount);
const keys = Array.from({ length: fieldCount }, (_, index) => `field${index}`);

const signalOf = (initial) => {
    const [read, set, update] = createSignal(initial);

    read.set = set;
    read.update = update;

    return read;
};

const build = (sharedParent) => {
    const parent = signalOf(Object.fromEntries(keys.map((key) => [key, ''])));
    const own = Object.fromEntries(keys.map((key) => [key, signalOf('')]));
    const watches = keys.map((key) => {
        const value = sharedParent ? createComputed(() => parent()[key]) : own[key];
        const states = Array.from({ length: FIELD_STATES }, (_, state) =>
            createComputed(() => (state === 0 ? value() : value().length > 99999)),
        );
        const watch = createWatch(() => states.forEach((state) => state()), () => {}, false);

        watch.run();

        return watch;
    });
    const write = sharedParent
        ? (key, value) => parent.update((current) => ({ ...current, [key]: value }))
        : (key, value) => own[key].set(value);

    return { write, watches };
};

const measure = (sharedParent, edits) => {
    const { write, watches } = build(sharedParent);
    let dirtyViews = 0;
    let writeTime = 0;
    const start = performance.now();

    for (let edit = 0; edit < edits; edit++) {
        const writeStart = performance.now();

        write(keys[fieldCount - 1 - (edit % editedFields)], `value ${edit}`);
        writeTime += performance.now() - writeStart;

        for (const watch of watches) {
            if (watch[SIGNAL].dirty) {
                dirtyViews++;
                watch.run();
            }
        }
    }

    return { total: performance.now() - start, writeTime, dirtyViews };
};

// Both cases are warmed up before either is timed, so the first one does not pay for the JIT.
for (const sharedParent of [true, false]) {
    measure(sharedParent, WARMUP_EDITS);
}

// The shared-parent write copies the whole model (O(N)); that is part of its cost, so it is reported separately.
for (const sharedParent of [true, false]) {
    const { total, writeTime, dirtyViews } = measure(sharedParent, EDITS);
    const label = sharedParent ? 'child value = computed(() => parent()[key]) ' : 'independent signal per field        ';

    console.log(
        `${label} ${fieldCount} fields: ${(total / EDITS).toFixed(3)} ms/edit (${(writeTime / EDITS).toFixed(3)} of it the write itself), ${(dirtyViews / EDITS).toFixed(0)} consumers dirty per edit`,
    );
}
