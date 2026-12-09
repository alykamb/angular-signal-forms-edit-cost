import { createWatch } from '@angular/core/primitives/signals';

/**
 * The only place in this project that uses a signal primitive.
 *
 * Angular does not expose "this signal was marked dirty" publicly: an `effect()` or `computed()` first checks
 * whether its inputs really changed and stays silent when they did not. A watch is notified at the earlier
 * step, when something it read is marked dirty, so it is the only way to see the marks themselves.
 *
 * It adds one consumer per reader, so it must stay out of any measurement. The diagnostic is mounted on request
 * and destroyed when it is turned off.
 *
 * Marks that arrive in the same task are reported together, after the task, once each watch has been re-armed.
 */
export function watchDirtyMarks(
    readers: ReadonlyArray<() => unknown>,
    onMarked: (indexes: readonly number[]) => void,
): () => void {
    const pending = new Set<number>();
    let scheduled = false;
    let destroyed = false;

    const watches = readers.map((read, index) => {
        const watch = createWatch(
            () => void read(),
            () => {
                pending.add(index);

                if (!scheduled) {
                    scheduled = true;
                    queueMicrotask(report);
                }
            },
            false,
        );

        watch.run();

        return watch;
    });

    function report(): void {
        const marked = [...pending].sort((a, b) => a - b);

        pending.clear();
        scheduled = false;

        if (destroyed) {
            return;
        }

        // Running a watch re-arms it, so that the next mark is reported too.
        marked.forEach((index) => watches[index].run());
        onMarked(marked);
    }

    return () => {
        destroyed = true;
        watches.forEach((watch) => watch.destroy());
    };
}
