import { expect, test } from '@playwright/test';
import { gotoStable, expectNoHorizontalOverflow } from './helpers';

test('counselling sticky controls fit a 320px phone and compact without losing focus', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await gotoStable(page, '/');
    const bar = page.getByRole('region', { name: 'Counselling call to action' });
    // This is an editor-controlled section. Disabled environments do not expose it.
    test.skip(await page.locator('[data-home-sticky-cta]').count() === 0, 'Counselling sticky CTA disabled on this deployment');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(bar).toBeVisible();
    await bar.getByRole('button', { name: 'Show counselling shortcuts' }).click();
    const toggle = bar.getByRole('button', { name: 'Compact counselling shortcuts' });
    await expect(toggle).toBeVisible();
    await expectNoHorizontalOverflow(page, 'homepage sticky CTA at 320px');
    const boxes = await bar.locator('a:visible, button:visible').evaluateAll((elements) =>
        elements.map((element) => { const rect = element.getBoundingClientRect(); return { left: rect.left, right: rect.right }; }),
    );
    expect(boxes.length).toBeGreaterThan(0);
    expect(boxes.every((box) => box.left >= 0 && box.right <= 321)).toBeTruthy();

    await toggle.click();
    const compact = bar.getByRole('button', { name: 'Show counselling shortcuts' });
    await expect(compact).toBeFocused();
    await expect(compact).toHaveAttribute('aria-expanded', 'false');
    await expect(bar.locator('a:visible')).toHaveCount(0);
    await compact.click();
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
});
