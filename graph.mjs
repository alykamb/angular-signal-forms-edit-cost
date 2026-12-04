import { createComputed, createSignal, createWatch, SIGNAL } from '@angular/core/primitives/signals';

const FIELD_STATES = 16;
const EDITS = 2000;
const fieldCount = Number(process.argv[2] ?? 500);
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

for (const sharedParent of [true, false]) {
    const { write, watches } = build(sharedParent);
    let dirtyViews = 0;
    const start = performance.now();

    for (let edit = 0; edit < EDITS; edit++) {
        write(keys[fieldCount - 1 - (edit % 50)], `value ${edit}`);

        for (const watch of watches) {
            if (watch[SIGNAL].dirty) {
                dirtyViews++;
                watch.run();
            }
        }
    }

    const perEdit = (performance.now() - start) / EDITS;
    const label = sharedParent ? 'child value = computed(() => parent()[key]) ' : 'independent signal per field        ';

    console.log(`${label} ${fieldCount} fields: ${perEdit.toFixed(3)} ms/edit, ${(dirtyViews / EDITS).toFixed(0)} consumers dirty per edit`);
}
