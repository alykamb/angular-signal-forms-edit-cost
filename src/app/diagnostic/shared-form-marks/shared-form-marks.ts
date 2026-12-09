import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { form, FormField } from '@angular/forms/signals';
import { readBoundStates } from '../bound-states';
import { DirtyMarks } from '../dirty-marks';
import { MarksSummary } from '../marks-summary';

const KEYS = Array.from({ length: 30 }, (_, index) => `field${index}`);

@Component({
    selector: 'app-shared-form-marks',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormField, MarksSummary],
    templateUrl: './shared-form-marks.html',
    styleUrl: '../marks-panel.css',
})
export class SharedFormMarks {
    readonly model = signal<Record<string, string>>(Object.fromEntries(KEYS.map((key) => [key, ''])));
    readonly tree = form(this.model);
    readonly cells = KEYS.map((key) => this.tree[key]);
    readonly marks = new DirtyMarks(this.cells.map((cell) => () => readBoundStates(cell)));
}
