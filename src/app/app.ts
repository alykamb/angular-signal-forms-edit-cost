import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { DirtyMarksDiagnostic } from './diagnostic/dirty-marks-diagnostic';
import { FormComparison } from './form-comparison/form-comparison';

@Component({
    selector: 'app-root',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [FormComparison, DirtyMarksDiagnostic],
    templateUrl: './app.html',
})
export class App {
    readonly showDiagnostic = signal(false);
}
