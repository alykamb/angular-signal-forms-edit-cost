import { ChangeDetectionStrategy, Component, input, type OnChanges } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { fieldKeys } from '../field-keys';
import { ReactiveField } from './reactive-field';

@Component({
    selector: 'app-reactive-form',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ReactiveField],
    templateUrl: './reactive-form.html',
})
export class ReactiveFormExample implements OnChanges {
    readonly fieldCount = input.required<number>();

    group = new FormGroup<Record<string, FormControl<string>>>({});
    fields: ReadonlyArray<{ key: string; control: FormControl<string> }> = [];

    ngOnChanges(): void {
        this.fields = fieldKeys(this.fieldCount()).map((key) => ({
            key,
            control: new FormControl('', { nonNullable: true }),
        }));
        this.group = new FormGroup(Object.fromEntries(this.fields.map(({ key, control }) => [key, control])));
    }

    appendToLastField(): void {
        const control = this.fields.at(-1)!.control;

        control.setValue(`${control.value}!`);
    }
}
