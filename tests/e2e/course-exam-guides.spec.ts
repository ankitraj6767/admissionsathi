import { expect, test, type Page } from '@playwright/test';
import { expectSingleH1, gotoStable } from './helpers';

async function firstDetail(page: Page, family: 'courses' | 'exams') {
    await gotoStable(page, '/' + family);
    const hrefs = await page.locator('main a[href]').evaluateAll(links => links.map(link => link.getAttribute('href') || ''));
    return hrefs.find(href => new RegExp('^/' + family + '/[a-z0-9][a-z0-9-]+$').test(href) &&
        !['category', 'level'].includes(href.split('/').at(-1)!));
}

for (const family of ['courses', 'exams'] as const) {
    test(`${family} guide keeps section navigation, title and planner reachable on narrow screens`, async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 900 });
        const href = await firstDetail(page, family);
        test.skip(!href, 'No published detail records found in catalogue.');
        const response = await gotoStable(page, href!);
        expect(response?.status() ?? 200).toBeLessThan(400);
        const nav = page.getByRole('navigation', { name: family === 'courses' ? 'Course sections' : 'Exam sections' });
        const title = page.getByRole('heading', { level: 1 });
        await expectSingleH1(page);
        await expect(nav.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
        await expect(page.getByRole('link', { name: 'Open admission planner', exact: true }).first()).toBeVisible();
        for (const width of [320, 360, 390, 768, 1280]) {
            await page.setViewportSize({ width, height: 900 });
            const bounds = await title.evaluate(element => {
                const box = element.getBoundingClientRect();
                return { right: box.right, unclipped: element.scrollWidth <= element.clientWidth + 1 };
            });
            expect(bounds.unclipped).toBe(true);
            expect(bounds.right).toBeLessThanOrEqual(width + 1);
            const rail = await nav.boundingBox();
            expect(rail).not.toBeNull();
            expect(rail!.x + rail!.width).toBeLessThanOrEqual(width + 1);
        }
        await page.setViewportSize({ width: 320, height: 900 });
        const target = family === 'courses' ? { segment: 'career', label: 'Career' } : { segment: 'papers', label: 'Papers & Mocks' };
        const deep = await gotoStable(page, href! + '/' + target.segment);
        expect(deep?.status() ?? 200).toBeLessThan(400);
        const active = nav.getByRole('link', { name: target.label });
        await expect(active).toHaveAttribute('aria-current', 'page');
        await expect.poll(async () => active.evaluate(element => {
            const rect = element.getBoundingClientRect();
            const rail = element.closest('nav')!.querySelector('div:last-child')!.getBoundingClientRect();
            return rect.left >= rail.left - 1 && rect.right <= rail.right + 1;
        })).toBe(true);
        await expectSingleH1(page);
        const scrollX = await page.evaluate(() => { window.scrollTo(9000, 0); return window.scrollX; });
        expect(scrollX).toBe(0);
    });
}
