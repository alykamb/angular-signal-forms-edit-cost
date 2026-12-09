import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
    selector: 'app-marks-summary',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <p class="summary">
            The last change (a keystroke or a blur) marked <strong>{{ lastMarked() ?? '–' }}</strong> of {{ size() }} fields dirty
            <button type="button" (click)="reset.emit()">Reset counts</button>
        </p>
    `,
})
export class MarksSummary {
    readonly lastMarked = input.required<number | null>();
    readonly size = input.required<number>();
    readonly reset = output();
}
