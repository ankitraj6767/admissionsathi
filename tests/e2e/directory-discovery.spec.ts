import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, gotoStable } from './helpers';

test.describe('directory discovery', () => {
    test('searching a directory preserves filters and sort but resets pagination', async ({ page }) => {
        await gotoStable(page, '/courses?level=Undergraduate&sort=name-asc&page=2');
        const search = page.getByRole('combobox', { name: 'Search courses' });
        await search.fill('data science');
        await search.press('Enter');
        await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe('data science');
        const url = new URL(page.url());
        expect(url.pathname).toBe('/courses');
        expect(url.searchParams.get('level')).toBe('Undergraduate');
        expect(url.searchParams.get('sort')).toBe('name-asc');
        expect(url.searchParams.has('page')).toBe(false);
        await expect(search).toHaveValue('data science');
    });

    test('mobile filters discard changes on Escape and apply a single staged edit', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 900 });
        await gotoStable(page, '/courses?q=engineering&page=2');
        const trigger = page.getByRole('button', { name: /^Filters/ });
        await trigger.click();
        const sheet = page.getByRole('dialog', { name: 'Filters' });
        await sheet.getByRole('radio', { name: 'Postgraduate', exact: true }).check();
        expect(new URL(page.url()).searchParams.has('level')).toBe(false);
        await page.keyboard.press('Escape');
        await expect(sheet).toBeHidden();
        await expect(trigger).toBeFocused();
        expect(new URL(page.url()).searchParams.has('level')).toBe(false);

        await trigger.click();
        await sheet.getByRole('radio', { name: 'Postgraduate', exact: true }).check();
        await sheet.getByRole('button', { name: 'Show results' }).click();
        await expect.poll(() => new URL(page.url()).searchParams.get('level')).toBe('Postgraduate');
        expect(new URL(page.url()).searchParams.get('q')).toBe('engineering');
        expect(new URL(page.url()).searchParams.has('page')).toBe(false);
        await expectNoHorizontalOverflow(page, 'mobile course filters');
    });

    test('a one-character global query shows a useful empty state', async ({ page }) => {
        await gotoStable(page, '/search?q=x');
        await expect(page.getByText('Enter at least two characters')).toBeVisible();
        await expect(page.getByRole('navigation', { name: 'Search directories' }).getByRole('link', { name: 'Colleges' })).toBeVisible();
    });
});
