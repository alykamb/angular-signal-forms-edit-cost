import { ChangeDetectionStrategy, Component, input, signal, type OnChanges } from '@angular/core';
import { form, type FieldTree } from '@angular/forms/signals';
import { fieldKeys } from '../field-keys';
import { SignalField } from './signal-field';

@Component({
    selector: 'app-signal-form',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [SignalField],
    templateUrl: './signal-form.html',
})
export class SignalFormExample implements OnChanges {
    readonly fieldCount = input.required<number>();
    readonly model = signal<Record<string, string>>({});
    readonly tree = form(this.model);

    fields: ReadonlyArray<{ key: string; field: FieldTree<string> }> = [];

    ngOnChanges(): void {
        const keys = fieldKeys(this.fieldCount());

        this.model.set(Object.fromEntries(keys.map((key) => [key, ''])));
        this.fields = keys.map((key) => ({ key, field: this.tree[key] }));
    }

    appendToLastField(): void {
        this.fields.at(-1)!.field().value.update((value) => `${value}!`);
    }
}
