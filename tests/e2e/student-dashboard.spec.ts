import { expect, test } from '@playwright/test';
import { gotoStable, expectSingleH1 } from './helpers';
import { signIn } from './admin-helpers';

test('dashboard deep links do not expose account content to an unauthenticated visitor', async ({ page }) => {
    await gotoStable(page, '/dashboard/saved');
    await page.waitForURL(/\/login/, { timeout: 20000 });
    expect(new URL(page.url()).pathname).toBe('/login');
    await expect(page.getByRole('navigation', { name: 'Dashboard' })).toHaveCount(0);
});

test('local seeded student dashboard keeps tool actions and active section navigation usable at mobile widths', async ({ page }) => {
    const base = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000');
    const password = process.env.SEED_STUDENT_PASSWORD;
    test.skip(!password || !['localhost', '127.0.0.1', '[::1]', '::1'].includes(base.hostname), 'Requires an explicitly provisioned local student fixture, never production credentials.');
    await page.setViewportSize({ width: 360, height: 900 });
    const login = await signIn(page, process.env.SEED_STUDENT_EMAIL ?? 'student@admissionsathi.org', password!);
    expect(login.signedIn).toBe(true);
    await gotoStable(page, '/dashboard');
    await expectSingleH1(page);
    const nav = page.getByRole('navigation', { name: 'Dashboard' });
    const tools = page.getByRole('region', { name: 'Turn your shortlist into an action plan' });
    await expect(tools.getByRole('link', { name: 'Open admission planner' })).toBeVisible();
    for (const [label, href] of [
        ['Find colleges', '/college-match'],
        ['Check dates', '/admission-calendar'],
        ['Compare priorities', '/college-decision'],
        ['Explore careers', '/career-explorer'],
    ]) {
        await expect(tools.getByRole('link', { name: new RegExp(label) })).toHaveAttribute('href', href);
    }
    for (const width of [320, 360, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        for (const locator of [nav, tools, page.getByRole('heading', { level: 1 })]) {
            const box = await locator.boundingBox();
            expect(box).not.toBeNull();
            expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
        }
        const scrollX = await page.evaluate(() => { window.scrollTo(9000, 0); return window.scrollX; });
        expect(scrollX).toBe(0);
    }
    await page.setViewportSize({ width: 320, height: 900 });
    await expect(nav.getByRole('button', { name: 'Sign out' })).toBeVisible();
    for (const [path, label] of [['saved', 'Saved items'], ['bookings', 'My bookings'], ['predictions', 'Predictor history'], ['profile', 'Profile & privacy']]) {
        const response = await gotoStable(page, '/dashboard/' + path);
        expect(response?.status() ?? 200).toBeLessThan(400);
        await expectSingleH1(page);
        const selected = nav.getByRole('link', { name: label, exact: true });
        await expect(selected).toHaveAttribute('aria-current', 'page');
        await expect.poll(async () => selected.evaluate(element => {
            const item = element.getBoundingClientRect();
            const rail = element.closest('ul')!.getBoundingClientRect();
            return item.left >= rail.left - 1 && item.right <= rail.right + 1;
        })).toBe(true);
    }
});
