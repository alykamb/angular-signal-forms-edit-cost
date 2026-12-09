import { expect, test } from 'playwright/test';

test('loads the reproduction without console errors', async ({ page }) => {
    const errors: string[] = [];

    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto('/');
    await expect(page.getByRole('textbox')).toHaveCount(500);
    await page.getByRole('textbox', { name: 'Field 500', exact: true }).pressSequentially('hello');
    await expect(page.getByRole('textbox', { name: 'Field 500', exact: true })).toHaveValue('hello');
    await page.getByRole('combobox', { name: 'Form type' }).selectOption('reactive');
    await expect(page.getByRole('textbox')).toHaveCount(500);
    await page.getByRole('textbox', { name: 'Field 500', exact: true }).pressSequentially('hello');
    await expect(page.getByRole('textbox', { name: 'Field 500', exact: true })).toHaveValue('hello');
    expect(errors).toEqual([]);
});

for (const type of ['signal', 'reactive']) {
    for (const count of [100, 500, 1500]) {
        test(`${type}: real input and programmatic updates with ${count} fields`, async ({ page }) => {
            await page.goto('/');
            await page.getByRole('combobox', { name: 'Form type' }).selectOption(type);
            await page.getByRole('combobox', { name: 'Fields', exact: true }).selectOption(String(count));
            await expect(page.getByRole('textbox')).toHaveCount(count);
            // There must never be a second, hidden comparison form doing extra work.
            await expect(page.locator(type === 'signal' ? 'app-reactive-form' : 'app-signal-form')).toHaveCount(0);

            const first = page.getByRole('textbox', { name: 'Field 1', exact: true });
            const middle = page.getByRole('textbox', { name: `Field ${count / 2}`, exact: true });
            const last = page.getByRole('textbox', { name: `Field ${count}`, exact: true });

            await first.pressSequentially('first');
            await middle.pressSequentially('middle');
            await last.pressSequentially('last');
            // The button reads the form state, then writes back through the public form interface.
            // This also checks that typing reached the model, rather than only changing the DOM.
            await page.getByRole('button', { name: 'Append to last field' }).click();
            await expect(first).toHaveValue('first');
            await expect(middle).toHaveValue('middle');
            await expect(last).toHaveValue('last!');
            await last.press('End');
            await last.pressSequentially('x');
            await last.press('Backspace');
            await page.getByRole('button', { name: 'Append to last field' }).click();
            await expect(last).toHaveValue('last!!');

            const unchangedValues = await page.getByRole('textbox').evaluateAll((inputs) =>
                inputs.map((input) => (input as HTMLInputElement).value),
            );
            expect(unchangedValues.filter(Boolean)).toEqual(['first', 'middle', 'last!!']);
        });
    }

    test(`${type}: changing field count resets the model and supports removed/re-added fields`, async ({ page }) => {
        await page.goto('/');
        await page.getByRole('combobox', { name: 'Form type' }).selectOption(type);

        for (const count of [1500, 100, 500]) {
            await page.getByRole('combobox', { name: 'Fields', exact: true }).selectOption(String(count));
            await expect(page.getByRole('textbox')).toHaveCount(count);
            const last = page.getByRole('textbox', { name: `Field ${count}`, exact: true });

            await expect(last).toHaveValue('');
            await last.pressSequentially('new');
            await page.getByRole('button', { name: 'Append to last field' }).click();
            await expect(last).toHaveValue('new!');
            await expect(page.getByRole('textbox', { name: 'Field 1', exact: true })).toHaveValue('');
        }
    });
}

test('changing form type mounts a fresh form', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('textbox', { name: 'Field 1', exact: true }).pressSequentially('signal');
    await page.getByRole('combobox', { name: 'Form type' }).selectOption('reactive');
    await expect(page.getByRole('textbox', { name: 'Field 1', exact: true })).toHaveValue('');
    await page.getByRole('textbox', { name: 'Field 1', exact: true }).pressSequentially('reactive');
    await page.getByRole('combobox', { name: 'Form type' }).selectOption('signal');
    await expect(page.getByRole('textbox', { name: 'Field 1', exact: true })).toHaveValue('');
});

test('fits a narrow viewport', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    await expect(page.getByRole('textbox')).toHaveCount(500);
    await expect(page.getByRole('combobox', { name: 'Fields', exact: true })).toHaveValue('500');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    if (process.env.SCREENSHOT_PATH) {
        await page.screenshot({ path: process.env.SCREENSHOT_PATH, fullPage: true });
    }
});
