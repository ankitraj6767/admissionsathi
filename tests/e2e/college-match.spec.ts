import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, expectSingleH1, gotoStable } from './helpers';

test.describe('college matcher', () => {
    test('mobile wizard can progress through preferences and submit a personal annual budget', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 900 });
        const response = await gotoStable(page, '/college-match');
        expect(response?.status() ?? 200).toBeLessThan(400);
        await expectSingleH1(page);
        await expect(page.getByRole('heading', { name: 'What would you like to study?' })).toBeVisible();
        await page.getByRole('button', { name: /Continue/ }).click();
        await expect(page.getByRole('heading', { name: 'Where would you prefer to study?' })).toBeVisible();
        await page.getByRole('button', { name: /Continue/ }).click();
        await page.getByLabel(/Maximum annual tuition/).fill('100000');
        await expectNoHorizontalOverflow(page, '/college-match @ 360px');
        await page.getByRole('button', { name: /Find my matches/ }).click();
        await expect(page).toHaveURL(/budget=100000.*#match-results/);
        await expect(page.locator('main')).toBeVisible();
        await expectNoHorizontalOverflow(page, '/college-match results @ 360px');
    });

    test('malformed direct preference parameters never crash the route', async ({ page }) => {
        const response = await gotoStable(page, '/college-match?discipline=..%2Fadmin&state=delhi&state=bihar&budget=money');
        expect(response?.status() ?? 200).toBeLessThan(400);
        await expect(page.locator('main')).toBeVisible();
        expect((await page.locator('main').innerText()).toLowerCase()).not.toContain('application error');
    });
});
