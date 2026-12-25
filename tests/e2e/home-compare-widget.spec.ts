import { expect, test } from '@playwright/test';
import { gotoStable } from './helpers';

const key = 'as_compare_colleges';

test('homepage comparison remains an explicit actual tray through mobile query races and clearing', async ({ page }) => {
    const base = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:3000');
    test.skip(!['localhost', '127.0.0.1', '[::1]', '::1'].includes(base.hostname), 'Local fixture-only browser test.');
    await page.setViewportSize({ width: 320, height: 900 });
    await page.addInitScript(storageKey => { try { window.localStorage.removeItem(storageKey); } catch { /* no storage on this origin */ } }, key);

    let releaseOld!: () => void;
    let finishOld!: () => void;
    let startOld!: () => void;
    const oldGate = new Promise<void>(resolve => { releaseOld = resolve; });
    const oldDone = new Promise<void>(resolve => { finishOld = resolve; });
    const oldStarted = new Promise<void>(resolve => { startOld = resolve; });

    const labels = new Map([['fixture-old-college', 'Fixture Old College'], ['fixture-new-college', 'Fixture New College'], ['fixture-second-college', 'Fixture Second College']]);
    await page.route('**/api/search/suggest?*', async route => {
        const q = new URL(route.request().url()).searchParams.get('q');
        const slug = q === 'fixture old' ? 'fixture-old-college' : q === 'fixture new' ? 'fixture-new-college' : q === 'fixture second' ? 'fixture-second-college' : undefined;
        if (!slug) return route.continue();
        try {
            if (slug === 'fixture-old-college') { startOld(); await oldGate; }
            await route.fulfill({ json: { term: q, groups: [{ type: 'college', hits: [{ id: slug, label: labels.get(slug), url: '/colleges/' + slug }] }] } });
        } catch {
            // The obsolete intercepted request may have been cancelled by the browser.
        } finally {
            if (slug === 'fixture-old-college') finishOld();
        }
    });
    await page.route('**/api/colleges/mini?*', async route => {
        const slugs = (new URL(route.request().url()).searchParams.get('slugs') ?? '').split(',');
        await route.fulfill({ json: { colleges: slugs.filter(slug => labels.has(slug)).map(slug => ({ id: slug, slug, name: labels.get(slug), location: 'Fixture city', ownership: 'Public', rating: 0, ratingCount: 0 })) } });
    });

    try {
        await gotoStable(page, '/');
        const heading = page.getByRole('heading', { name: 'Your selected colleges', exact: true });
        test.skip(await heading.count() === 0, 'Homepage comparison widget is disabled in this fixture.');
        const widget = heading.locator('xpath=ancestor::section[1]');
        await expect(widget.getByText(/0 selected/)).toBeVisible();
        await expect(widget.getByRole('button', { name: 'Compare Now' })).toBeDisabled();
        expect(await page.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey) ?? '[]'), key)).toEqual([]);

        await widget.getByRole('button', { name: 'Search colleges to add' }).click();
        const input = widget.getByRole('searchbox', { name: 'Search colleges to compare' });
        const oldRequest = page.waitForRequest(request => new URL(request.url()).pathname === '/api/search/suggest' && new URL(request.url()).searchParams.get('q') === 'fixture old');
        await input.fill('fixture old');
        await oldRequest;
        await oldStarted;
        await input.fill('fixture new');
        const newChoice = widget.getByRole('button', { name: 'Add Fixture New College to comparison' });
        await expect(newChoice).toBeVisible();
        releaseOld();
        await oldDone;
        await expect(widget.getByRole('button', { name: 'Add Fixture Old College to comparison' })).toHaveCount(0);
        await newChoice.click();

        const selected = widget.getByRole('list', { name: 'Selected colleges' });
        await expect(selected.getByRole('link', { name: 'Fixture New College' })).toBeVisible();
        await expect(selected.getByText('No rating recorded')).toBeVisible();
        await widget.getByRole('button', { name: 'Search colleges to add' }).click();
        await widget.getByRole('searchbox', { name: 'Search colleges to compare' }).fill('fixture second');
        await widget.getByRole('button', { name: 'Add Fixture Second College to comparison' }).click();
        await expect(widget.getByRole('link', { name: 'Compare Now' })).toHaveAttribute('href', '/compare-colleges?colleges=fixture-new-college,fixture-second-college');
        await expect(selected.getByRole('link', { name: 'Fixture Second College' })).toBeVisible();

        for (const width of [320, 360, 390, 768, 1280]) {
            await page.setViewportSize({ width, height: 900 });
            const bounds = await widget.boundingBox();
            expect(bounds).not.toBeNull();
            expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 1);
            const rows = await selected.getByRole('listitem').evaluateAll(items => items.map(item => item.getBoundingClientRect().right));
            expect(rows.every(right => right <= width + 1)).toBeTruthy();
            expect(await page.evaluate(() => { window.scrollTo(9000, 0); return window.scrollX; })).toBe(0);
        }
        await widget.getByRole('button', { name: 'Remove Fixture New College from comparison' }).click();
        await widget.getByRole('button', { name: 'Remove Fixture Second College from comparison' }).click();
        await expect(widget.getByText(/0 selected/)).toBeVisible();
        await expect(selected).toHaveCount(0);
        await expect(widget.getByRole('button', { name: 'Compare Now' })).toBeDisabled();
        expect(await page.evaluate(storageKey => JSON.parse(localStorage.getItem(storageKey) ?? '[]'), key)).toEqual([]);
    } finally {
        releaseOld();
    }
});
