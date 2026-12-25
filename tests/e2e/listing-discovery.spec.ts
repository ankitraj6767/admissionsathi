import { expect, test } from '@playwright/test';
import { expectSingleH1, gotoStable } from './helpers';

const query = 'zzzznotrealcataloguerecord';

const fixtures = [
    { path: '/resources', url: `/resources?q=${query}&type=guide&year=2026`, nav: 'Resource types', active: 'Guides', next: 'Mock Tests', search: 'Search resources', expected: 'type=mock_test', keep: 'year=2026' },
    { path: '/articles', url: `/articles?q=${query}&category=Career+Guidance`, nav: 'Article topics', active: 'Career Guidance', next: 'Exam Preparation', search: 'Search articles', expected: 'category=Exam+Preparation' },
    { path: '/news', url: `/news?q=${query}&category=result`, nav: 'News topics', active: 'Result', next: 'Registration', search: 'Search news', expected: 'category=registration' },
];

for (const fixture of fixtures) {
    test(`${fixture.path} preserves mobile query selections and exposes meaningful empty recovery`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 880 });
        const res = await gotoStable(page, fixture.url);
        expect(res?.status() ?? 200).toBeLessThan(400);
        await expectSingleH1(page);
        await expect(page.getByLabel(fixture.search)).toHaveValue(query);
        const nav = page.getByRole('navigation', { name: fixture.nav });
        const active = nav.getByRole('link', { name: fixture.active, exact: true });
        await expect(active).toHaveAttribute('aria-current', 'page');
        await expect.poll(async () => active.evaluate(element => {
            const rect = element.getBoundingClientRect();
            const rail = element.closest('nav')!.querySelector('div:last-child')!.getBoundingClientRect();
            return rect.left >= rail.left - 1 && rect.right <= rail.right + 1;
        })).toBe(true);
        await expect(page.getByRole('heading', { name: /No .* match these selections/ })).toBeVisible();
        const next = nav.getByRole('link', { name: fixture.next, exact: true });
        const href = (await next.getAttribute('href'))!;
        expect(href).toContain('q=' + query);
        expect(href).toContain(fixture.expected);
        expect(href).not.toContain('page=');
        if (fixture.keep) expect(href).toContain(fixture.keep);

        for (const width of [320, 360, 390, 768, 1280]) {
            await page.setViewportSize({ width, height: 880 });
            const rail = await nav.boundingBox();
            expect(rail).not.toBeNull();
            expect(rail!.x + rail!.width).toBeLessThanOrEqual(width + 1);
            const title = await page.getByRole('heading', { level: 1 }).boundingBox();
            expect(title).not.toBeNull();
            expect(title!.x + title!.width).toBeLessThanOrEqual(width + 1);
        }
        await page.setViewportSize({ width: 320, height: 880 });
        await expect(page.getByRole('link', { name: 'Reset filters', exact: true }).first()).toBeVisible();
        const scrollX = await page.evaluate(() => { window.scrollTo(9000, 0); return window.scrollX; });
        expect(scrollX).toBe(0);
    });
}
