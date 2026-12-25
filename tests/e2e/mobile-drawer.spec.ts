import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow, gotoStable } from './helpers';

/**
 * Regression guard for the mobile drawer outage.
 *
 * The drawer is declared inside the site header, which applies
 * `backdrop-blur-md`. A non-`none` `backdrop-filter` makes an element the
 * containing block for its fixed-position descendants, so `fixed inset-0`
 * resolved to the ~64px header box: the backdrop covered only the header strip
 * and the nav list was clipped to zero height. The drawer opened showing nothing
 * but the logo and the close button.
 *
 * These tests assert the panel really fills the viewport and that the top-level
 * sections expand, which is what the containing-block bug broke.
 */
test.describe('mobile navigation drawer', () => {
    test.beforeEach(async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await gotoStable(page, '/');
    });

    test('fills the viewport rather than being trapped inside the header', async ({ page }) => {
        await page.getByRole('button', { name: 'Open menu' }).click();

        const panel = page.getByRole('dialog', { name: 'Site menu' });
        await expect(panel).toBeVisible();

        const viewport = page.viewportSize()!;
        const box = await panel.boundingBox();
        expect(box).not.toBeNull();

        // The regression produced a panel only as tall as the header (~64px).
        expect(box!.height).toBeGreaterThan(viewport.height * 0.9);
        expect(box!.y).toBeLessThan(4);
    });

    test('renders the top-level nav items', async ({ page }) => {
        await page.getByRole('button', { name: 'Open menu' }).click();
        const panel = page.getByRole('dialog', { name: 'Site menu' });

        // Seeded/fallback header menu always contains these sections.
        for (const label of ['Courses', 'Colleges', 'Predictors', 'Exams']) {
            await expect(
                panel.getByRole('button', { name: label, exact: true }).or(
                    panel.getByRole('link', { name: label, exact: true }),
                ),
            ).toBeVisible();
        }
    });

    test('expands a section to reveal its child links', async ({ page }) => {
        await page.getByRole('button', { name: 'Open menu' }).click();
        const panel = page.getByRole('dialog', { name: 'Site menu' });

        const courses = panel.getByRole('button', { name: 'Courses', exact: true });
        await expect(courses).toHaveAttribute('aria-expanded', 'false');

        await courses.click();
        await expect(courses).toHaveAttribute('aria-expanded', 'true');

        // At least one child link must now be visible and clickable.
        const childLinks = panel.locator('ul ul a');
        expect(await childLinks.count()).toBeGreaterThan(0);
        await expect(childLinks.first()).toBeVisible();
    });

    test('closes on the close button and on Escape', async ({ page }) => {
        const open = page.getByRole('button', { name: 'Open menu' });
        const panel = page.getByRole('dialog', { name: 'Site menu' });

        await open.click();
        await expect(panel).toBeVisible();
        await panel.getByRole('button', { name: 'Close menu' }).click();
        await expect(panel).toBeHidden();

        await open.click();
        await expect(panel).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
    });

    test('moves keyboard focus into the drawer and restores it on Escape', async ({ page }) => {
        const trigger = page.getByRole('button', { name: 'Open menu' });
        const dialog = page.getByRole('dialog', { name: 'Site menu' });
        await trigger.click();
        await expect(dialog.getByRole('button', { name: 'Close menu', exact: true })).toBeFocused();

        // Shift+Tab from the first focusable link must stay in the dialog.
        const focusables = dialog.locator('a[href], button:not([disabled])');
        await focusables.first().focus();
        await page.keyboard.press('Shift+Tab');
        await expect(focusables.last()).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(focusables.first()).toBeFocused();

        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
    });

    test('does not introduce horizontal overflow while open', async ({ page }) => {
        await page.getByRole('button', { name: 'Open menu' }).click();
        await expect(page.getByRole('dialog', { name: 'Site menu' })).toBeVisible();
        await expectNoHorizontalOverflow(page, 'drawer open @390');
    });
});

test.describe('header search dialog', () => {
    test('centres in the viewport instead of inside the header', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 800 });
        await gotoStable(page, '/');

        const trigger = page.getByRole('button', { name: 'Search', exact: true }).first();
        const dialog = page.getByRole('dialog', { name: 'Site search' });

        // The trigger is a Client Component, so a click that lands before hydration is
        // simply dropped. Retry the click until the dialog opens rather than racing it.
        await expect(async () => {
            await trigger.click();
            await expect(dialog).toBeVisible({ timeout: 1_000 });
        }).toPass({ timeout: 15_000 });

        const box = await page.locator('[data-header-overlay]').boundingBox();
        // Real overlay covers the viewport; the semantic dialog is its panel.
        expect(box!.height).toBeGreaterThan(600);
        await expect(dialog.getByRole('combobox')).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
        await expect(trigger).toBeFocused();
    });
});

test('320px drawer stays within viewport and keyboard focus never reaches the page behind it', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await gotoStable(page, '/');
    const trigger = page.getByRole('button', { name: 'Open menu' });
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'Site menu' });
    await expect(dialog.getByRole('button', { name: 'Close menu' })).toBeFocused();
    const bounds = await dialog.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(321);
    await expectNoHorizontalOverflow(page, 'drawer @320');
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Site search' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});

test('desktop first click pins a hovered menu and its panel remains inside the viewport', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await gotoStable(page, '/');
    const nav = page.getByRole('navigation', { name: 'Primary' });
    const trigger = nav.getByRole('button', { name: 'More', exact: true });
    test.skip(!await trigger.isVisible(), 'CMS does not expose this menu');
    await trigger.hover();
    await trigger.click();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const panel = nav.getByRole('group', { name: 'More' });
    const bounds = await panel.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(1281);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(721);
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
});
