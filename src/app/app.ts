import {
    ApplicationRef,
    ChangeDetectionStrategy,
    Component,
    createComponent,
    EnvironmentInjector,
    inject,
    InjectionToken,
    input,
    Injector,
    signal,
    type Type,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { type FieldTree, form, FormField } from '@angular/forms/signals';
import { FanOutIndependentSignals, FanOutSignalForms } from './fan-out-demo';
import { countDirtyConsumers } from './fan-out-probe';

const KEYS = new InjectionToken<readonly string[]>('KEYS');

const EDITS = 20;
const RUNS = 7;
const EDITED_FIELDS = 50;

interface EditableCase {
    edit(key: string, value: string): void;
}

interface CaseResult {
    readonly name: string;
    readonly init: number;
    readonly edits: number;
}

const keysOf = (count: number): string[] => Array.from({ length: count }, (_, index) => `field${index}`);

@Component({
    selector: 'reactive-field',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ReactiveFormsModule],
    template: `<input [formControl]="control()" />`,
})
class ReactiveField {
    readonly control = input.required<FormControl<string>>();
}

@Component({
    selector: 'signal-field',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormField],
    template: `<input [formField]="field()" />`,
})
class SignalField {
    readonly field = input.required<FieldTree<string>>();
}

@Component({
    selector: 'signal-form-inline-case',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormField],
    template: `@for (key of keys; track key) {
        <input [formField]="tree[key]" />
    }`,
})
class SignalFormInlineCase implements EditableCase {
    readonly keys = inject(KEYS);

    readonly model = signal<Record<string, string>>(Object.fromEntries(this.keys.map((key) => [key, ''])));

    readonly tree = form(this.model);

    edit(key: string, value: string): void {
        this.tree[key]().value.set(value);
    }
}

@Component({
    selector: 'reactive-case',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ReactiveField],
    template: `@for (key of keys; track key) {
        <reactive-field [control]="group.controls[key]" />
    }`,
})
class ReactiveCase implements EditableCase {
    readonly keys = inject(KEYS);

    readonly group = new FormGroup(
        Object.fromEntries(this.keys.map((key) => [key, new FormControl('', { nonNullable: true })])),
    );

    edit(key: string, value: string): void {
        this.group.controls[key].setValue(value);
    }
}

@Component({
    selector: 'signal-form-case',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [SignalField],
    template: `@for (key of keys; track key) {
        <signal-field [field]="tree[key]" />
    }`,
})
class SignalFormCase implements EditableCase {
    readonly keys = inject(KEYS);

    readonly model = signal<Record<string, string>>(Object.fromEntries(this.keys.map((key) => [key, ''])));

    readonly tree = form(this.model);

    edit(key: string, value: string): void {
        this.tree[key]().value.set(value);
    }
}

const CASES: ReadonlyArray<{ readonly name: string; readonly type: Type<EditableCase> }> = [
    { name: 'Reactive forms, [formControl]', type: ReactiveCase },
    { name: 'Signal forms, [formField] in a component per field', type: SignalFormCase },
    { name: 'Signal forms, [formField] directly in the @for', type: SignalFormInlineCase },
];

const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

const median = (values: number[]): number => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

@Component({
    selector: 'app-root',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FanOutSignalForms, FanOutIndependentSignals],
    template: `
        <h1>Signal forms: the cost of one edit grows with the number of fields</h1>
        <h2>One edit marks every field dirty</h2>
        <p>
            Angular's signal graph marks a signal <em>dirty</em> when something it depends on may have changed, and only
            finds out later whether it did. This is not the form state <code>dirty()</code>, which only a real edit
            changes, and not <code>touched()</code>, which only a blur changes. Fields that flash were marked dirty by
            your edit.
        </p>
        <div class="demo">
            <section><fan-out-signal-forms /></section>
            <section><fan-out-independent-signals /></section>
        </div>
        <h2>Timing</h2>
        <p>
            Each case renders N text inputs and then writes {{ edits }} values, one field at a time, calling
            <code>ApplicationRef.tick()</code> after every write. Only the write and the tick are timed. Times are the
            median of {{ runs }} runs in milliseconds, for the {{ edits }} edits together. Reactive forms write the DOM
            synchronously in <code>setValue()</code>, while signal forms update it during the tick, so the timed region
            holds the model write plus change detection in both cases but not the same share of each.
        </p>
        <label>
            Fields
            <select #count (change)="fieldCount.set(+count.value)">
                @for (option of options; track option) {
                    <option [value]="option" [selected]="option === fieldCount()">{{ option }}</option>
                }
            </select>
        </label>
        <button type="button" [disabled]="running()" (click)="run()">Run</button>
        @if (running()) {
            <p>Running…</p>
        }
        @if (results().length) {
            <table>
                <thead>
                    <tr>
                        <th>{{ fieldCount() }} fields</th>
                        <th>Init (ms)</th>
                        <th>{{ edits }} edits (ms)</th>
                        <th>Per edit (ms)</th>
                        <th>× reactive</th>
                    </tr>
                </thead>
                <tbody>
                    @for (result of results(); track result.name) {
                        <tr>
                            <td>{{ result.name }}</td>
                            <td>{{ result.init.toFixed(1) }}</td>
                            <td>{{ result.edits.toFixed(1) }}</td>
                            <td>{{ (result.edits / edits).toFixed(2) }}</td>
                            <td>{{ (result.edits / results()[0].edits).toFixed(1) }}</td>
                        </tr>
                    }
                </tbody>
            </table>
        }
        <div id="stage" #stage></div>
    `,
})
export class App {
    readonly #applicationRef = inject(ApplicationRef);

    readonly #environmentInjector = inject(EnvironmentInjector);

    readonly #injector = inject(Injector);

    readonly options = [100, 500, 1500];

    readonly edits = EDITS;

    readonly runs = RUNS;

    readonly fieldCount = signal(500);

    readonly results = signal<readonly CaseResult[]>([]);

    readonly running = signal(false);

    constructor() {
        const search = new URLSearchParams(location.search);
        const auto = Number(search.get('auto'));

        (window as unknown as { probeFanOut: (count: number) => Record<string, number> }).probeFanOut = (count) =>
            countDirtyConsumers(this.#injector, count);
        (window as unknown as { runRepro: (count: number, only?: number) => Promise<readonly CaseResult[]> }).runRepro = (
            count,
            only,
        ) => this.#measureAll(count, only);

        if (this.options.includes(auto)) {
            this.fieldCount.set(auto);
            setTimeout(() => void this.run());
        }
    }

    async run(): Promise<void> {
        this.running.set(true);
        this.results.set([]);

        try {
            this.results.set(await this.#measureAll(this.fieldCount()));
        } finally {
            this.running.set(false);
        }
    }

    async #measureAll(count: number, only?: number): Promise<readonly CaseResult[]> {
        const results: CaseResult[] = [];

        if (!Number.isInteger(count) || count < 1) {
            throw new RangeError(`count must be a positive integer, got ${count}`);
        }

        if (only !== undefined && !Number.isInteger(only)) {
            throw new RangeError(`only must be a case index between 0 and ${CASES.length - 1}, got ${only}`);
        }

        const cases = only === undefined ? CASES : CASES.slice(only, only + 1);

        if (cases.length === 0) {
            throw new RangeError(`only must be a case index between 0 and ${CASES.length - 1}, got ${only}`);
        }

        for (const { name, type } of cases) {
            await nextTask();
            results.push({ name, ...(await this.#measure(type, count)) });
        }

        return results;
    }

    async #measure(type: Type<EditableCase>, count: number): Promise<{ init: number; edits: number }> {
        const keys = keysOf(count);
        const inits: number[] = [];
        const edits: number[] = [];

        for (let run = 0; run <= RUNS; run++) {
            const { init, edit } = await this.#measureOnce(type, keys);

            if (run > 0) {
                inits.push(init);
                edits.push(edit);
            }
        }

        return { init: median(inits), edits: median(edits) };
    }

    async #measureOnce(type: Type<EditableCase>, keys: string[]): Promise<{ init: number; edit: number }> {
        const host = document.getElementById('stage')!.appendChild(document.createElement('div'));
        const elementInjector = Injector.create({
            providers: [{ provide: KEYS, useValue: keys }],
            parent: this.#injector,
        });
        const ref = createComponent(type, { environmentInjector: this.#environmentInjector, elementInjector, hostElement: host });

        this.#applicationRef.attachView(ref.hostView);

        const editedFields = Math.min(EDITED_FIELDS, keys.length);
        let init = 0;
        let edit = 0;

        try {
            const start = performance.now();

            this.#applicationRef.tick();
            init = performance.now() - start;

            for (let index = 0; index < EDITS; index++) {
                await nextTask();

                const editStart = performance.now();

                ref.instance.edit(keys[keys.length - 1 - (index % editedFields)], `value ${index}`);
                this.#applicationRef.tick();
                edit += performance.now() - editStart;
            }
        } finally {
            ref.destroy();
            host.remove();
        }

        return { init, edit };
    }
}
