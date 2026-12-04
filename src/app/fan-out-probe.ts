import { Injector, signal } from '@angular/core';
import { createWatch, SIGNAL } from '@angular/core/primitives/signals';
import { form } from '@angular/forms/signals';

export const STATES = [
    'value',
    'controlValue',
    'disabled',
    'required',
    'invalid',
    'touched',
    'dirty',
    'readonly',
    'hidden',
    'pending',
    'errors',
    'name',
    'minLength',
    'maxLength',
    'min',
    'max',
    'pattern',
] as const;

export type StateReader = (state: Record<string, unknown>) => unknown;

export const readerOf = (name: string): StateReader => (state) => {
    const member = state[name];

    return typeof member === 'function' ? (member as () => unknown)() : member;
};

export const countDirtyConsumers = (injector: Injector, count: number): Record<string, number> => {
    const keys = Array.from({ length: count }, (_, index) => `field${index}`);
    const model = signal<Record<string, string>>(Object.fromEntries(keys.map((key) => [key, ''])));
    const tree = form(model, { injector });
    const result: Record<string, number> = {};

    if (keys.length === 0) {
        return result;
    }

    for (const name of STATES) {
        const read = readerOf(name);
        const watches = keys.map((key) => {
            const watch = createWatch(() => read(tree[key]() as unknown as Record<string, unknown>), () => {}, false);

            watch.run();

            return watch;
        });

        tree[keys[count - 1]]().value.set(`edited ${name}`);
        result[name] = watches.filter((watch) => (watch as unknown as Record<symbol, { dirty: boolean }>)[SIGNAL].dirty).length;
        watches.forEach((watch) => watch.destroy());
    }

    return result;
};
