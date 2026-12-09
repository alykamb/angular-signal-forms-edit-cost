import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormField, type FieldTree } from '@angular/forms/signals';

@Component({
    selector: 'app-signal-field',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormField],
    templateUrl: './signal-field.html',
})
export class SignalField {
    readonly field = input.required<FieldTree<string>>();
    readonly label = input.required<string>();
}
