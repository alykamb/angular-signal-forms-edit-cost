import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { readBoundStates } from '../bound-states';
import { DirtyMarks } from '../dirty-marks';
import { MarksSummary } from '../marks-summary';

const COUNT = 30;

@Component({
    selector: 'app-separate-forms-marks',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormField, MarksSummary],
    templateUrl: './separate-forms-marks.html',
    styleUrl: '../marks-panel.css',
})
export class SeparateFormsMarks {
    readonly cells = Array.from({ length: COUNT }, () => form(signal('')));
    readonly marks = new DirtyMarks(this.cells.map((cell) => () => readBoundStates(cell)));
}
