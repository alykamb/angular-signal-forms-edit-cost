import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

@Component({
    selector: 'app-reactive-field',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ReactiveFormsModule],
    templateUrl: './reactive-field.html',
})
export class ReactiveField {
    readonly control = input.required<FormControl<string>>();
    readonly label = input.required<string>();
}
