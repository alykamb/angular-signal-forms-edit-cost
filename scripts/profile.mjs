import { chromium } from 'playwright';

// Observe the browser externally. No probes or custom scheduling are added to the Angular app.
const url = process.env.REPRO_URL ?? 'http://localhost:4200';
const text = 'abcdefghijklmnopqrstuvwxyz0123456789';
const browser = await chromium.launch();
const page = await browser.newPage();
const session = await page.context().newCDPSession(page);
const samples = [];

await session.send('Performance.enable');

async function metrics() {
    const { metrics } = await session.send('Performance.getMetrics');

    return Object.fromEntries(metrics.map(({ name, value }) => [name, value]));
}

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

try {
    for (const count of [100, 500, 1500]) {
        for (let run = 0; run < 3; run++) {
            // Alternate order so one form type does not always get a colder browser.
            const types = run % 2 ? ['reactive', 'signal'] : ['signal', 'reactive'];

            for (const type of types) {
                await page.goto(url);
                await page.getByRole('combobox', { name: 'Form type' }).selectOption(type);
                await page.getByRole('combobox', { name: 'Fields', exact: true }).selectOption(String(count));
                await page.getByRole('textbox', { name: `Field ${count}`, exact: true }).focus();
                await page.keyboard.type('warmup', { delay: 40 });
                await page.waitForTimeout(100);

                const before = await metrics();

                await page.keyboard.type(text, { delay: 40 });
                await page.waitForTimeout(100);

                const after = await metrics();

                samples.push({
                    count,
                    type,
                    task: ((after.TaskDuration - before.TaskDuration) * 1000) / text.length,
                    script: ((after.ScriptDuration - before.ScriptDuration) * 1000) / text.length,
                });
            }
        }
    }

    console.log('Median of 3 runs, 36 real keystrokes each. Renderer CPU ms/edit, not keystroke latency.');
    console.log('Includes browser/event/layout overhead; use a Performance trace to attribute the work.');
    for (const count of [100, 500, 1500]) {
        for (const type of ['signal', 'reactive']) {
            const rows = samples.filter((sample) => sample.count === count && sample.type === type);

            console.log(
                `${count} fields, ${type}: ${median(rows.map((row) => row.task)).toFixed(3)} task ms/edit, ` +
                `${median(rows.map((row) => row.script)).toFixed(3)} script ms/edit`,
            );
        }
    }
} finally {
    await browser.close();
}
