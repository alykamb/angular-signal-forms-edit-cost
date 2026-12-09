import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ReactiveFormExample } from '../reactive-form/reactive-form';
import { SignalFormExample } from '../signal-form/signal-form';

@Component({
    selector: 'app-form-comparison',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [ReactiveFormExample, SignalFormExample],
    templateUrl: './form-comparison.html',
})
export class FormComparison {
    readonly fieldCounts = [100, 500, 1500];
    readonly fieldCount = signal(500);
    readonly formType = signal('signal');
}
