import { afterNextRender, DestroyRef, inject, signal } from '@angular/core';
import { watchDirtyMarks } from './dirty-watch';

/** How many times each field was marked dirty, and how many fields the last edit marked. */
export class DirtyMarks {
    readonly counts = signal<readonly number[]>([]);
    readonly lastMarked = signal<number | null>(null);
    readonly size: number;

    #counting = false;

    constructor(readers: ReadonlyArray<() => unknown>) {
        const destroyRef = inject(DestroyRef);

        this.size = readers.length;
        this.counts.set(readers.map(() => 0));

        const stop = watchDirtyMarks(readers, (marked) => {
            if (!this.#counting) {
                return;
            }

            this.counts.update((counts) => counts.map((count, index) => (marked.includes(index) ? count + 1 : count)));
            this.lastMarked.set(marked.length);
        });

        // Binding the inputs marks the fields while the form is being set up. That is not an edit, so counting
        // starts once the first render and its follow-up work are done.
        afterNextRender(() => {
            const timer = setTimeout(() => (this.#counting = true));

            destroyRef.onDestroy(() => clearTimeout(timer));
        });
        destroyRef.onDestroy(stop);
    }

    reset(): void {
        this.counts.set(this.counts().map(() => 0));
        this.lastMarked.set(null);
    }

    /** Alternates between two CSS animations, so that each mark restarts the flash. */
    flashOf(index: number): 'a' | 'b' | null {
        const count = this.counts()[index];

        return count === 0 ? null : count % 2 ? 'a' : 'b';
    }
}
