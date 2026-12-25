import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, expectSingleH1, gotoStable } from './helpers';

test.describe('admission calendar', () => {
    test('mobile source filters and explicit local export stay usable', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 900 });
        const response = await gotoStable(page, '/admission-calendar');
        expect(response?.status() ?? 200).toBeLessThan(400);
        await expectSingleH1(page);
        await expect(page.getByRole('heading', { name: 'Admission calendar', exact: true })).toBeVisible();
        await page.getByLabel('Date view').selectOption('all');
        await page.getByLabel('Category').selectOption('Scholarships');
        const results = page.getByRole('region', { name: 'Reviewed dates' });
        const select = results.getByRole('checkbox', { name: /Select AICTE Pragati Scholarship/ });
        await expect(select).toBeVisible();
        const button = page.getByRole('button', { name: 'Download selected (.ics)' });
        await expect(button).toBeDisabled();
        await select.check();
        const downloadPromise = page.waitForEvent('download');
        await button.click();
        expect((await downloadPromise).suggestedFilename()).toBe('admissionsathi-reviewed-admission-calendar.ics');
        await expectNoHorizontalOverflow(page, '/admission-calendar @ 360px');
    });
});
