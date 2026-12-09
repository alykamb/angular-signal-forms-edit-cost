import { ChangeDetectionStrategy, Component } from '@angular/core';
import { SeparateFormsMarks } from './separate-forms-marks/separate-forms-marks';
import { SharedFormMarks } from './shared-form-marks/shared-form-marks';

@Component({
    selector: 'app-dirty-marks-diagnostic',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [SharedFormMarks, SeparateFormsMarks],
    templateUrl: './dirty-marks-diagnostic.html',
})
export class DirtyMarksDiagnostic {}
