import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, gotoStable } from './helpers';

test('guest admission planner persists progress and is usable on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await gotoStable(page, '/admission-planner');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Turn your shortlist into a plan');
    await page.getByLabel('College or university').fill('Test institution');
    await page.getByLabel(/programme/i).fill('Engineering');
    await page.getByRole('button', { name: /add to my plan/i }).click();
    const card = page.getByRole('article', { name: 'Test institution' });
    await expect(card).toBeVisible();
    await card.getByRole('checkbox', { name: /prepare required documents/i }).check();
    await card.getByLabel('Application status').selectOption('applied');
    await expectNoHorizontalOverflow(page, 'admission planner @360');
    await page.reload();
    await expect(card.getByRole('checkbox', { name: /prepare required documents/i })).toBeChecked();
    await expect(card.getByLabel('Application status')).toHaveValue('applied');
});
