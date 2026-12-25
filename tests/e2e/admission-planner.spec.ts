import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, gotoStable } from './helpers';

test('guest admission planner persists progress and is usable on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await gotoStable(page, '/admission-planner');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Turn your shortlist into a plan');
    await page.getByLabel('College or university').fill('Test institution');
    await page.getByLabel(/programme/i).fill('Engineering');
    await page.getByRole('button', { name: /add to my plan/i }).click();
    const card = page.getByRole('article', { name: 'Test institution' });
    await expect(card).toBeVisible();
    await card.getByRole('checkbox', { name: /prepare required documents/i }).check();
    await card.getByLabel('Application status').selectOption('applied');
    await expectNoHorizontalOverflow(page, 'admission planner @320');
    await page.reload();
    await expect(card.getByRole('checkbox', { name: /prepare required documents/i })).toBeChecked();
    await expect(card.getByLabel('Application status')).toHaveValue('applied');
});

test('planner updates an open second tab without writing stale details', async ({ page, context }) => {
    await gotoStable(page, '/admission-planner');
    await page.getByLabel('College or university').fill('Shared browser plan');
    await page.getByRole('button', { name: /add to my plan/i }).click();
    const other = await context.newPage();
    await gotoStable(other, '/admission-planner');
    const card = page.getByRole('article', { name: 'Shared browser plan' });
    const otherCard = other.getByRole('article', { name: 'Shared browser plan' });
    await card.getByRole('button', { name: 'Edit details' }).click();
    await card.getByLabel('Programme (optional)').fill('My draft');
    await otherCard.getByRole('checkbox', { name: /prepare required documents/i }).check();
    await expect(card.getByRole('checkbox', { name: /prepare required documents/i })).toBeChecked();
    await card.getByRole('button', { name: 'Save details' }).click();
    await expect(otherCard.getByText('My draft')).toBeVisible();
    await expect(otherCard.getByRole('checkbox', { name: /prepare required documents/i })).toBeChecked();
    await other.close();
});
