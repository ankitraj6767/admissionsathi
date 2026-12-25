import { expect, test } from '@playwright/test';
import { publicDestination } from '../../src/lib/public-settings';
import { expectNoHorizontalOverflow, expectSingleH1, gotoStable } from './helpers';

test.describe('homepage', () => {
    test('loads with a single h1 and the primary landmarks', async ({ page }) => {
        const response = await gotoStable(page, '/');
        expect(response?.status() ?? 200).toBeLessThan(400);

        await expectSingleH1(page);
        await expect(page.locator('header').first()).toBeVisible();
        await expect(page.locator('main')).toBeVisible();
        await expect(page.locator('footer').first()).toBeAttached();
        await expect(page).toHaveTitle(/.+/);
    });

    test('header navigation is reachable', async ({ page }) => {
        await gotoStable(page, '/');

        const desktopNav = page.getByRole('navigation', { name: /primary/i });
        const menuButton = page.getByRole('button', { name: /open menu/i });

        // Wait for one of the affordances to render before deciding which branch to
        // assert — reading `isVisible()` straight after navigation can catch the page
        // mid-stream and send the test down the wrong path.
        await expect(desktopNav.or(menuButton).first()).toBeVisible();

        // Exactly one of the two navigation affordances is visible at any width.
        const desktopVisible = await desktopNav.isVisible().catch(() => false);
        if (desktopVisible) {
            await expect(desktopNav).toBeVisible();
        } else {
            await expect(menuButton).toBeVisible();
            await menuButton.click();
            const mobileDialog = page.getByRole('dialog', { name: /site menu/i });
            await expect(mobileDialog.getByRole('navigation', { name: /mobile/i })).toBeVisible();
            await mobileDialog.getByRole('button', { name: /close menu/i }).click();
            await expect(mobileDialog).toBeHidden();
        }
    });

    test('sticky counselling CTA defers to the callback form and remains pinned when browsing', async ({ page }) => {
        await gotoStable(page, '/');

        const stickyCta = page.getByRole('region', { name: /counselling call to action/i });
        const viewportHeight = page.viewportSize()?.height ?? 0;
        const expectPinnedToBottom = async () => {
            await expect
                .poll(async () => {
                    const box = await stickyCta.boundingBox();
                    return box ? Math.abs(viewportHeight - (box.y + box.height)) : Number.POSITIVE_INFINITY;
                })
                .toBeLessThanOrEqual(1);
        };

        const callback = page.locator('[data-home-callback-form]');
        test.skip(await page.locator('[data-home-sticky-cta]').count() === 0, 'Sticky CTA disabled by CMS');
        if (await callback.count()) {
            await callback.scrollIntoViewIfNeeded();
            await expect(stickyCta).toBeHidden();
        }
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await expect(stickyCta).toBeVisible();
        await expect(stickyCta.getByRole('button',{name:'Show counselling shortcuts'})).toHaveAttribute('aria-expanded','false');
        await expectPinnedToBottom();

        const footerLegalLink = page.locator('footer').getByRole('link', { name: 'Sitemap', exact: true });
        await footerLegalLink.scrollIntoViewIfNeeded();
        await expect(footerLegalLink).toBeVisible();
        await expect
            .poll(async () => {
                // Homepage media can finish sizing after the first jump. Keep
                // following the real page end before checking footer clearance.
                await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
                const [ctaBox, legalLinkBox] = await Promise.all([stickyCta.boundingBox(), footerLegalLink.boundingBox()]);
                if (!ctaBox || !legalLinkBox) return false;
                return legalLinkBox.y + legalLinkBox.height <= ctaBox.y + 1;
            })
            .toBe(true);
        await expectPinnedToBottom();
    });

    test('sticky counselling CTA remains homepage-only', async ({ page }) => {
        await gotoStable(page, '/book-counselling');
        await expect(page.getByRole('region', { name: /counselling call to action/i })).toHaveCount(0);
    });

    test('hero exposes the search entry point', async ({ page }) => {
        await gotoStable(page, '/');
        await expect(page.getByRole('combobox').first()).toBeVisible();
    });

    test('configured footer social links use matching brand icons and real destinations', async ({ page }) => {
        await gotoStable(page, '/');

        const footer = page.locator('footer').first();
        const socialIcons = [
            ['Facebook', 'facebook-f'],
            ['Instagram', 'instagram'],
            ['YouTube', 'youtube'],
            ['LinkedIn', 'linkedin-in'],
            ['X', 'x-twitter'],
            ['Telegram', 'telegram'],
        ] as const;

        for (const [label, iconName] of socialIcons) {
            const link = footer.getByRole('link', { name: label, exact: true });
            if ((await link.count()) === 0) continue;
            await expect(link, label + ' footer link').toHaveCount(1);
            const href = (await link.getAttribute('href'))!;
            expect(publicDestination(href)).toBe(href);
            await expect(link.locator(`[data-brand-icon="${iconName}"]`), `${label} brand icon`).toHaveCount(1);
            await expect(link).toHaveAttribute('target', '_blank');
            await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
        }
    });

    for (const width of [320, 360, 390]) {
        test(`mobile wordmark and controls are fully visible at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 800 });
            await gotoStable(page, '/');
            const header = page.locator('header').first();
            const brand = header.locator('a').filter({ has: page.locator('[data-brand-name]') }).first();
            const search = header.getByRole('button', { name: 'Search', exact: true });
            const menu = header.getByRole('button', { name: 'Open menu', exact: true });
            await expect(brand).toBeVisible();
            await expect(search).toBeVisible();
            await expect(menu).toBeVisible();
            await page.evaluate(async () => { await document.fonts.ready; });
            const layout = await brand.evaluate((element) => {
                const bounds = element.getBoundingClientRect();
                const names = Array.from(element.querySelectorAll<HTMLElement>('[data-brand-name]'));
                return {
                    right: bounds.right,
                    noClippedName: names.length > 0 && names.every((name) =>
                        name.scrollWidth <= name.clientWidth + 1 &&
                        name.scrollHeight <= name.clientHeight + 1 &&
                        name.getBoundingClientRect().right <= bounds.right + 1,
                    ),
                };
            });
            expect(layout.noClippedName).toBe(true);
            const searchBox = await search.boundingBox();
            expect(searchBox).not.toBeNull();
            expect(layout.right).toBeLessThanOrEqual(searchBox!.x);
            const headerBounds = await header.boundingBox();
            expect(headerBounds).not.toBeNull();
            expect(headerBounds!.x + headerBounds!.width).toBeLessThanOrEqual(width + 1);
        });
    }

    for (const width of [360, 390, 768, 1280]) {
        test(`no horizontal overflow at ${width}px`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            await gotoStable(page, '/');
            await page.waitForTimeout(300);
            await expectNoHorizontalOverflow(page, `home @ ${width}px`);
        });
    }
});
