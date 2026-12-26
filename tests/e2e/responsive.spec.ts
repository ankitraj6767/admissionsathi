import { expect, test } from '@playwright/test';
import {
    BREAKPOINTS,
    DESKTOP_NAV_MIN_WIDTH,
    expectNoHorizontalOverflow,
    gotoStable,
} from './helpers';

const PAGES = ['/', '/colleges', '/book-counselling'];

// One browser project is enough — the viewport is what matters here.
test.describe.configure({ mode: 'parallel' });

test.describe('responsive layout', () => {
    for (const width of BREAKPOINTS) {
        test.describe(`${width}px`, () => {
            test('no horizontal overflow on key pages', async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });

                for (const path of PAGES) {
                    await gotoStable(page, path);
                    await page.waitForTimeout(250);
                    await expectNoHorizontalOverflow(page, `${path} @ ${width}px`);
                }
            });

            test('the header shows the right navigation for the width', async ({ page }) => {
                await page.setViewportSize({ width, height: 900 });
                await gotoStable(page, '/');

                const desktopNav = page.getByRole('navigation', { name: /primary/i });
                const menuButton = page.getByRole('button', { name: /open menu/i });

                if (width >= DESKTOP_NAV_MIN_WIDTH) {
                    await expect(desktopNav).toBeVisible();
                    await expect(menuButton).toBeHidden();
                } else {
                    await expect(menuButton).toBeVisible();
                    await expect(desktopNav).toBeHidden();
                }
            });

            test('tap targets in the header are at least 40px tall', async ({ page }) => {
                test.skip(width >= DESKTOP_NAV_MIN_WIDTH, 'Touch target rule checked on small screens.');

                await page.setViewportSize({ width, height: 900 });
                await gotoStable(page, '/');

                const box = await page.getByRole('button', { name: /open menu/i }).boundingBox();
                expect(box?.height ?? 0).toBeGreaterThanOrEqual(40);
                expect(box?.width ?? 0).toBeGreaterThanOrEqual(40);
            });
        });
    }


    for (const width of [1280, 1440, 1536, 2048]) {
        test('desktop navigation keeps every item on one row at ' + width + 'px', async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await gotoStable(page, '/');
            const nav = page.getByRole('navigation', { name: /primary/i });
            await expect(nav).toBeVisible();
            await expect(page.getByRole('button', { name: /open menu/i })).toBeHidden();
            const geometry = await nav.evaluate(element => {
                const boxes = [...element.children].map(child => child.getBoundingClientRect());
                return {
                    count: boxes.length,
                    rowSpread: Math.max(...boxes.map(box => box.top)) - Math.min(...boxes.map(box => box.top)),
                    left: Math.min(...boxes.map(box => box.left)),
                    right: Math.max(...boxes.map(box => box.right)),
                    slot: element.parentElement!.parentElement!.getBoundingClientRect().toJSON(),
                };
            });
            expect(geometry.count).toBeGreaterThan(0);
            expect(geometry.rowSpread).toBeLessThanOrEqual(1);
            expect(geometry.left).toBeGreaterThanOrEqual(geometry.slot.left - 1);
            expect(geometry.right).toBeLessThanOrEqual(geometry.slot.right + 1);
            await expectNoHorizontalOverflow(page, 'desktop header @ ' + width);
        });
    }


    test('the full menu remains available if a desktop CMS navigation is too wide', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await gotoStable(page, '/');
        const nav = page.getByRole('navigation', { name: /primary/i });
        const opener = page.getByRole('button', { name: /open menu/i });
        await expect(nav).toBeVisible();
        await nav.evaluate(element => { element.parentElement!.style.minWidth = '2000px'; });
        await expect(opener).toBeVisible();
        await expect(nav).toBeHidden();
        await opener.click();
        const dialog = page.getByRole('dialog', { name: /site menu/i });
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole('navigation', { name: /mobile/i })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await page.locator('nav[aria-label="Primary"]').evaluate(element => {
            element.parentElement!.style.minWidth = '';
        });
        await expect(nav).toBeVisible();
        await expect(opener).toBeHidden();
        await expectNoHorizontalOverflow(page, 'desktop navigation after recovery');
    });

    test('the mobile drawer opens and closes', async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await gotoStable(page, '/');

        const drawer = page.getByRole('navigation', { name: /mobile/i });

        // The drawer is client-side, so a click that lands before hydration is simply
        // dropped. Retry until it opens rather than racing hydration.
        await expect(async () => {
            await page.getByRole('button', { name: /open menu/i }).click();
            await expect(drawer).toBeVisible({ timeout: 1_000 });
        }).toPass({ timeout: 15_000 });

        // Scope to the dialog's own close control. Two elements carry the "Close menu"
        // label — the drawer's X button and the full-screen backdrop behind it — and
        // `.first()` picks the backdrop, whose centre the drawer panel then intercepts.
        await page
            .getByRole('dialog', { name: /site menu/i })
            .getByRole('button', { name: /close menu/i })
            .click();
        await expect(drawer).toBeHidden();
    });

    test('content stays readable when the viewport is very short', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 480 });
        await gotoStable(page, '/');
        await expectNoHorizontalOverflow(page, 'home @ 360x480');
        await expect(page.locator('main')).toBeVisible();
    });

    test('the public header remains pinned and the desktop counselling CTA stays in bounds', async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        await gotoStable(page, '/');

        const header = page.locator('header').first();
        const cta = header.getByRole('link', { name: 'Book Free Counselling', exact: true });

        await expect(header).toBeVisible();
        await expect(cta).toBeVisible();

        const ctaBox = await cta.boundingBox();
        expect(ctaBox).not.toBeNull();
        expect((ctaBox?.x ?? 0) + (ctaBox?.width ?? 0)).toBeLessThanOrEqual(1440);

        await page.evaluate(() => window.scrollTo(0, 900));
        await expect.poll(async () => (await header.boundingBox())?.y ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(1);
    });
});
