import { expect, test, type Page } from 'playwright/test';

const showDiagnostic = async (page: Page) => {
    await page.goto('/');
    await page.getByRole('checkbox', { name: 'Show the dirty-mark diagnostic' }).check();
    await expect(page.locator('app-dirty-marks-diagnostic')).toBeVisible();
};

const lastMarked = (page: Page, panel: string) => page.locator(`${panel} .summary strong`);

test('the diagnostic is off by default and is not mounted', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('app-dirty-marks-diagnostic')).toHaveCount(0);
    await expect(page.getByRole('textbox')).toHaveCount(500);
});

test('turning it off removes it', async ({ page }) => {
    await showDiagnostic(page);
    await expect(page.getByRole('textbox')).toHaveCount(500 + 60);
    await page.getByRole('checkbox', { name: 'Show the dirty-mark diagnostic' }).uncheck();
    await expect(page.locator('app-dirty-marks-diagnostic')).toHaveCount(0);
    await expect(page.getByRole('textbox')).toHaveCount(500);
});

test('an edit in one shared form marks the siblings, an edit in separate forms does not', async ({ page }) => {
    await showDiagnostic(page);

    const shared = page.getByRole('textbox', { name: 'Shared form field 7', exact: true });
    const separate = page.getByRole('textbox', { name: 'Separate form field 7', exact: true });

    await expect(lastMarked(page, 'app-shared-form-marks')).toHaveText('–');

    await shared.pressSequentially('a');
    await expect(shared).toHaveValue('a');
    await expect(lastMarked(page, 'app-shared-form-marks')).toHaveText('30');
    await expect(page.locator('app-shared-form-marks .cell[data-flash]')).toHaveCount(30);

    await separate.pressSequentially('a');
    await expect(separate).toHaveValue('a');
    await expect(lastMarked(page, 'app-separate-forms-marks')).toHaveText('1');
    await expect(page.locator('app-separate-forms-marks .cell[data-flash]')).toHaveCount(1);

    if (process.env.SCREENSHOT_PATH) {
        await page.locator('app-dirty-marks-diagnostic').screenshot({ path: process.env.SCREENSHOT_PATH });
    }
});

test('marks keep counting across edits, and can be reset', async ({ page }) => {
    await showDiagnostic(page);

    const shared = page.getByRole('textbox', { name: 'Shared form field 7', exact: true });
    const other = page.locator('app-shared-form-marks .cell').nth(0);

    await shared.pressSequentially('abc');
    await expect(other.locator('small')).toHaveText('marked ×3');
    await page.locator('app-shared-form-marks').getByRole('button', { name: 'Reset counts' }).click();
    await expect(other.locator('small')).toHaveText('marked ×0');
    await expect(lastMarked(page, 'app-shared-form-marks')).toHaveText('–');
    await expect(page.locator('app-shared-form-marks .cell[data-flash]')).toHaveCount(0);
});
