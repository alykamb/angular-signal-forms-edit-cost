import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { createWatch } from '@angular/core/primitives/signals';
import { form, FormField } from '@angular/forms/signals';
import { readerOf, STATES } from './fan-out-probe';

const CELLS = 30;
const FLASH_MS = 800;

const indexes = Array.from({ length: CELLS }, (_, index) => index);
const keys = indexes.map((index) => `field${index}`);
const noMarks = (): readonly number[] => indexes.map(() => 0);

/**
 * Tells which fields a write marks dirty: one watch per field reads a signal of the field, and a watch is
 * notified when something it read is marked dirty in the signal graph, whether or not the value really changed.
 */
class DirtyTracker {
    readonly #watches: ReturnType<typeof createWatch>[];

    readonly #pending = new Set<number>();

    #scheduled = false;

    constructor(
        readers: ReadonlyArray<() => unknown>,
        private readonly onDirty: (dirty: number[]) => void,
    ) {
        this.#watches = readers.map((read, index) => {
            const watch = createWatch(() => void read(), () => this.#notified(index), false);

            watch.run();

            return watch;
        });
    }

    destroy(): void {
        this.#watches.forEach((watch) => watch.destroy());
    }

    #notified(index: number): void {
        this.#pending.add(index);

        if (this.#scheduled) {
            return;
        }

        this.#scheduled = true;
        queueMicrotask(() => this.#publish());
    }

    #publish(): void {
        const dirty = [...this.#pending].sort((a, b) => a - b);

        this.#pending.clear();
        this.#scheduled = false;
        dirty.forEach((index) => this.#watches[index].run());
        this.onDirty(dirty);
    }
}

abstract class FanOutDemo {
    protected readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    readonly #trackers: DirtyTracker[] = [];

    readonly cells = indexes;

    readonly keys = keys;

    readonly total = CELLS;

    readonly marks = signal<readonly number[]>(noMarks());

    readonly lastDirty = signal<number | null>(null);

    readonly active = signal<number | null>(null);

    constructor() {
        inject(DestroyRef).onDestroy(() => this.#trackers.forEach((tracker) => tracker.destroy()));
    }

    reset(): void {
        this.marks.set(noMarks());
        this.lastDirty.set(null);
        this.onReset();
    }

    protected onReset(): void {}

    protected trackCells(readers: ReadonlyArray<() => unknown>): void {
        this.trackReaders(readers, (dirty) => this.#show(dirty));
    }

    protected trackReaders(readers: ReadonlyArray<() => unknown>, onDirty: (dirty: number[]) => void): void {
        this.#trackers.push(new DirtyTracker(readers, onDirty));
    }

    #show(dirty: number[]): void {
        const cells = this.host.querySelectorAll('.cell');

        this.marks.update((counts) => counts.map((count, index) => (dirty.includes(index) ? count + 1 : count)));
        this.lastDirty.set(dirty.length);
        dirty.forEach((index) =>
            cells[index]?.animate([{ backgroundColor: '#ffd54f' }, { backgroundColor: 'transparent' }], FLASH_MS),
        );
    }
}

@Component({
    selector: 'fan-out-signal-forms',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormField],
    template: `
        <h3>Example 1. Signal forms, one <code>form()</code> over {{ total }} fields</h3>
        <p>Type in any field.</p>
        <div class="cells">
            @for (index of cells; track index) {
                <label class="cell" [class.active]="active() === index">
                    <input [formField]="tree[keys[index]]" (focus)="active.set(index)" />
                    <small>marked dirty ×{{ marks()[index] }}</small>
                </label>
            }
        </div>
        <p class="summary">
            The last edit marked
            <strong>{{ lastDirty() ?? '–' }}</strong> of {{ total }} fields dirty
            <button type="button" (click)="reset()">Reset counts</button>
        </p>
        <table class="states">
            <caption>
                Signals of the fields that your last edit marked dirty
            </caption>
            <tbody>
                @for (state of stateNames; track state) {
                    <tr>
                        <td><code>{{ state }}()</code></td>
                        <td>{{ stateCounts()[state] ?? '–' }} of {{ total }}</td>
                    </tr>
                }
            </tbody>
        </table>
    `,
})
export class FanOutSignalForms extends FanOutDemo {
    readonly stateNames = STATES;

    readonly stateCounts = signal<Readonly<Record<string, number>>>({});

    #editing = false;

    #editTimer: ReturnType<typeof setTimeout> | undefined;

    readonly model = signal<Record<string, string>>(Object.fromEntries(keys.map((key) => [key, ''])));

    readonly tree = form(this.model);

    constructor() {
        super();
        const onInput = (): void => this.#startEdit();

        this.host.addEventListener('input', onInput, { capture: true });
        inject(DestroyRef).onDestroy(() => {
            this.host.removeEventListener('input', onInput, { capture: true });
            clearTimeout(this.#editTimer);
        });
        this.trackCells(keys.map((key) => () => this.tree[key]().value()));
        STATES.forEach((state) => {
            const read = readerOf(state);

            this.trackReaders(
                keys.map((key) => () => read(this.tree[key]() as unknown as Record<string, unknown>)),
                (dirty) => this.#editing && this.stateCounts.update((counts) => ({ ...counts, [state]: dirty.length })),
            );
        });
    }

    /**
     * Only what an edit marks dirty goes in the table, not what a blur marks dirty afterwards. It is called when the
     * input event is captured, before the field's own listener writes the value and before the first microtask
     * checkpoint after it.
     */
    #startEdit(): void {
        this.stateCounts.set({});
        this.#editing = true;
        clearTimeout(this.#editTimer);
        this.#editTimer = setTimeout(() => (this.#editing = false));
    }

    protected override onReset(): void {
        this.stateCounts.set({});
    }
}

@Component({
    selector: 'fan-out-independent-signals',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <h3>Example 2. The same {{ total }} fields, one independent signal each</h3>
        <p>Type in any field. Only that field is marked dirty.</p>
        <div class="cells">
            @for (index of cells; track index) {
                <label class="cell" [class.active]="active() === index">
                    <input [value]="values[index]()" (input)="write(index, $event)" (focus)="active.set(index)" />
                    <small>marked dirty ×{{ marks()[index] }}</small>
                </label>
            }
        </div>
        <p class="summary">
            The last edit marked
            <strong>{{ lastDirty() ?? '–' }}</strong> of {{ total }} fields dirty
            <button type="button" (click)="reset()">Reset counts</button>
        </p>
    `,
})
export class FanOutIndependentSignals extends FanOutDemo {
    readonly values = indexes.map(() => signal(''));

    constructor() {
        super();
        this.trackCells(indexes.map((index) => () => this.values[index]()));
    }

    write(index: number, event: Event): void {
        this.values[index].set((event.target as HTMLInputElement).value);
    }
}
