import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, gotoStable } from './helpers';

test.describe('homepage admission journey', () => {
    test('surfaces the public admission planner and student discovery choices', async ({ page }) => {
        await gotoStable(page, '/');
        const journey = page.locator('section[aria-labelledby="next-step-heading"]');
        await expect(journey).toBeVisible();
        await expect(journey.getByRole('link', { name: 'Plan my applications' })).toHaveAttribute('href', '/admission-planner');
        await expect(journey.locator('a[href="/courses"]')).toBeVisible();
        await expect(journey.locator('a[href="/colleges"]')).toBeVisible();
    });

    test('mobile shows independent exploration before the optional contact form', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 900 });
        await gotoStable(page, '/');
        const journey = page.locator('section[aria-labelledby="next-step-heading"]');
        await expect(journey).toBeVisible();
        const firstLeadField = page.locator('#lead-name');
        // The lead form is explicitly optional in the CMS. When it is disabled,
        // the independent discovery journey must still render.
        if (await firstLeadField.count()) {
            await expect(firstLeadField).toBeVisible();
            const [journeyBox, leadBox] = await Promise.all([journey.boundingBox(), firstLeadField.boundingBox()]);
            expect(journeyBox).not.toBeNull();
            expect(leadBox).not.toBeNull();
            expect(journeyBox!.y + journeyBox!.height).toBeLessThan(leadBox!.y);
        } else {
            await expect(journey.getByRole('link', { name: /find colleges/i })).toBeVisible();
        }
        await expectNoHorizontalOverflow(page, 'student journey @360px');
    });
    test('desktop journey starts just below search card instead of waiting for the taller callback', async ({ page }) => {
        await page.setViewportSize({ width: 1348, height: 926 });
        await gotoStable(page, '/');
        const hero = page.locator('[data-home-hero-card]');
        const journey = page.locator('section[aria-labelledby="next-step-heading"]');
        const callback = page.locator('[data-home-callback-form]');
        test.skip(await callback.count() === 0 || await journey.count() === 0, 'Optional form or journey disabled via CMS');
        const [heroBox, journeyBox, callbackBox] = await Promise.all([hero.boundingBox(), journey.boundingBox(), callback.boundingBox()]);
        expect(heroBox).not.toBeNull();
        expect(journeyBox).not.toBeNull();
        expect(callbackBox).not.toBeNull();
        expect(journeyBox!.x).toBeCloseTo(heroBox!.x, 0);
        expect(journeyBox!.y - (heroBox!.y + heroBox!.height)).toBeLessThanOrEqual(28);
        expect(callbackBox!.x).toBeGreaterThanOrEqual(heroBox!.x + heroBox!.width);
        await expectNoHorizontalOverflow(page, 'desktop journey @1348px');
    });
});
