import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, gotoStable } from './helpers';

test('search category links stay usable and preserve the query at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await gotoStable(page, '/search?q=IIT%20Delhi&type=college');
    const filters = page.getByRole('navigation', { name: 'Filter search by content type' });
    await expect(filters.getByRole('link', { name: 'Colleges', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('combobox', { name: 'Search colleges' })).toBeVisible();
    await expectNoHorizontalOverflow(page, 'college search @320');
    await filters.getByRole('link', { name: 'Courses', exact: true }).click();
    await expect.poll(() => {
        const url = new URL(page.url());
        return [url.searchParams.get('q'), url.searchParams.get('type')];
    }).toEqual(['IIT Delhi', 'course']);
    await expect(filters.getByRole('link', { name: 'Courses', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('combobox', { name: 'Search courses' })).toBeVisible();
    await expectNoHorizontalOverflow(page, 'course search @320');
});
