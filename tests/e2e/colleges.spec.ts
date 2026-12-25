import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, expectSingleH1, gotoStable } from './helpers';

const CARD_LINK = 'main a[href^="/colleges/"]';

test.describe('college listing', () => {
    test('listing page renders', async ({ page }) => {
        const response = await gotoStable(page, '/colleges');
        expect(response?.status() ?? 200).toBeLessThan(400);

        await expectSingleH1(page);
        await expect(page.locator('main')).toBeVisible();
        await expectNoHorizontalOverflow(page, '/colleges');
    });

    test('filter applied through a URL param keeps the page healthy', async ({ page }) => {
        await gotoStable(page, '/colleges?page=1&sort=popular');
        await expect(page.locator('main')).toBeVisible();
        await expectSingleH1(page);

        const body = (await page.locator('main').innerText()).toLowerCase();
        expect(body).not.toContain('application error');
    });

    test('an unmatched filter shows an empty state rather than an error', async ({ page }) => {
        await gotoStable(page, '/colleges?q=zzzznotarealcollegezzzz');
        await expect(page.locator('main')).toBeVisible();
        const body = (await page.locator('main').innerText()).toLowerCase();
        expect(body).not.toContain('application error');
    });

    test('a college detail page opens when the dataset has cards', async ({ page }) => {
        await gotoStable(page, '/colleges');

        const cards = page.locator(CARD_LINK);
        const count = await cards.count();
        test.skip(count === 0, 'No college cards rendered — seed data is not loaded.');

        const href = await cards.first().getAttribute('href');
        await cards.first().click();
        await page.waitForURL(/\/colleges\/[^/?]+/, { timeout: 20_000 });

        await expectSingleH1(page);
        await expect(page.locator('main')).toBeVisible();
        expect(page.url()).toContain(href ?? '/colleges/');
        await expectNoHorizontalOverflow(page, 'college detail');
    });


    test('college profile keeps identity, tool controls and section rail accessible on small screens', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 900 });
        await gotoStable(page, '/colleges');
        const first = page.locator('main article a[href^="/colleges/"]').filter({ hasText: /.+/ }).first();
        test.skip((await first.count()) === 0, 'No published college cards found.');
        const href = (await first.getAttribute('href'))!;
        test.skip(!/^\/colleges\/[^/?]+$/.test(href), 'Unexpected detail URL.');
        await gotoStable(page, href);
        const h1 = page.getByRole('heading', { level: 1 });
        const options = page.getByRole('complementary', { name: 'Your admission options' });
        const rail = page.getByRole('navigation', { name: 'College sections' });
        await expect(h1).toBeVisible();
        await expect(options.getByRole('link', { name: 'View admission details' })).toBeVisible();
        await expect(options.getByRole('link', { name: 'Open admission planner' })).toBeVisible();
        await expect(options.getByRole('button', { name: /compare|comparison/i })).toBeVisible();
        for (const width of [320, 360, 390, 768, 1280]) {
            await page.setViewportSize({ width, height: 900 });
            const geometry = await h1.evaluate((title) => {
                const titleBox = title.getBoundingClientRect();
                const hero = title.closest('section')!;
                const options = hero.querySelector('aside')!;
                const rail = hero.querySelector('nav[aria-label="College sections"]')!;
                return {
                    titleRight: titleBox.right, titleUnclipped: title.scrollWidth <= title.clientWidth + 1,
                    optionsRight: options.getBoundingClientRect().right, railRight: rail.getBoundingClientRect().right,
                };
            });
            expect(geometry.titleUnclipped).toBe(true);
            expect(geometry.titleRight).toBeLessThanOrEqual(width + 1);
            expect(geometry.optionsRight).toBeLessThanOrEqual(width + 1);
            expect(geometry.railRight).toBeLessThanOrEqual(width + 1);
        }

        await page.setViewportSize({ width: 360, height: 900 });
        await gotoStable(page, href + '/scholarships');
        const active = rail.getByRole('link', { name: 'Scholarships' });
        await expect(active).toHaveAttribute('aria-current', 'page');
        await expect.poll(async () => active.evaluate((element) => {
            const link = element.getBoundingClientRect();
            const scrollRail = element.closest('nav')!.querySelector('div:last-child')!.getBoundingClientRect();
            return link.left >= scrollRail.left - 1 && link.right <= scrollRail.right + 1;
        })).toBe(true);

        await gotoStable(page, href + '/courses');
        await expect(page.getByRole('heading', { name: /Courses & fees at/ })).toBeVisible();
        const scrollX = await page.evaluate(() => { window.scrollTo(9000, 0); return window.scrollX; });
        expect(scrollX).toBe(0);
    });

    test('detail tabs (courses, fees, cutoff, reviews) resolve when a college exists', async ({ page }) => {
        await gotoStable(page, '/colleges');
        const cards = page.locator(CARD_LINK);
        test.skip((await cards.count()) === 0, 'No college cards rendered — seed data is not loaded.');

        const href = await cards.first().getAttribute('href');
        const slugPath = (href ?? '').split('?')[0]?.replace(/\/$/, '') ?? '';
        test.skip(!slugPath.startsWith('/colleges/'), 'Unexpected card href.');

        for (const tab of ['courses', 'fees', 'cutoff', 'reviews']) {
            const response = await gotoStable(page, `${slugPath}/${tab}`);
            expect(response?.status() ?? 200, `${slugPath}/${tab}`).toBeLessThan(500);
            await expect(page.locator('main')).toBeVisible();
        }
    });
});
