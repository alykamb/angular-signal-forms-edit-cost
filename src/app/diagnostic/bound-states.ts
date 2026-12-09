import type { FieldTree } from '@angular/forms/signals';

/**
 * The state signals that `<input [formField]>` reads for every field it binds: the control value plus the
 * state it mirrors onto the element and its directives (see `nativeControlCreate` in `@angular/forms/signals`).
 * Watching exactly these gives the field the same consumers that a plain input already creates, and no others.
 */
const BOUND_STATES = [
    'controlValue',
    'disabled',
    'disabledReasons',
    'dirty',
    'errors',
    'hidden',
    'invalid',
    'max',
    'maxLength',
    'min',
    'minLength',
    'name',
    'pattern',
    'pending',
    'readonly',
    'required',
    'touched',
] as const;

export function readBoundStates(field: FieldTree<string>): void {
    const state = field() as unknown as Record<string, unknown>;

    for (const name of BOUND_STATES) {
        const member = state[name];

        if (typeof member === 'function') {
            member();
        }
    }
}
