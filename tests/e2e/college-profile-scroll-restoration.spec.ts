import { expect, test } from '@playwright/test';

/** History scroll restoration must not move a sticky section target between
 * touchstart and click. Use a published fixture rather than a fixed institution. */
test('college section history restores stable native touch and keyboard targets only on profile pages', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/colleges', { waitUntil: 'domcontentloaded' });
    expect(await page.locator('html').evaluate(el => getComputedStyle(el).scrollBehavior)).toBe('smooth');
    const link = page.locator('main article a[href^="/colleges/"]').first();
    test.skip(await link.count() === 0, 'No published college available in the fixture.');
    const base = await link.getAttribute('href');
    test.skip(!base || !/^\/colleges\/[a-z0-9][a-z0-9-]*$/.test(base), 'Unexpected college URL.');
    const courses = `${base}/courses`, fees = `${base}/fees`, anchor = '#college-section-content';
    await page.goto(courses, { waitUntil: 'domcontentloaded' });
    const rail = page.getByRole('navigation', { name: 'College sections' });
    const feesLink = rail.getByRole('link', { name: 'Fees', exact: true });
    await expect(rail.getByRole('link', { name: 'Courses & Fees', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(feesLink).toHaveAttribute('href', fees + anchor);
    expect(await page.locator('html').evaluate(el => getComputedStyle(el).scrollBehavior)).toBe('auto');
    const touch = Boolean(testInfo.project.use.hasTouch);
    if (touch) await feesLink.tap();
    else { await feesLink.focus(); await page.keyboard.press('Enter'); }
    await page.waitForURL(url => url.pathname === fees && url.hash === anchor, { waitUntil: 'domcontentloaded' });
    await expect(feesLink).toHaveAttribute('aria-current', 'page');
    await expect(page.locator('#college-section-content')).toBeFocused();
    await page.goBack({ waitUntil: 'domcontentloaded' });
    await page.waitForURL(url => url.pathname === courses, { waitUntil: 'domcontentloaded' });
    await expect(rail.getByRole('link', { name: 'Courses & Fees', exact: true })).toHaveAttribute('aria-current', 'page');
    // A visible legitimate tap should still hit the same anchor on the next
    // frame, not a different section because the document is animating.
    await feesLink.scrollIntoViewIfNeeded();
    const first = await feesLink.evaluate(el => {
        const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, scroll: scrollY };
    });
    const next = await feesLink.evaluate(el => new Promise<{ y:number;scroll:number;href:string|null }>(resolve => {
        requestAnimationFrame(() => { const r = el.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2;
            resolve({ y, scroll: scrollY, href: document.elementFromPoint(x,y)?.closest('a')?.getAttribute('href') ?? null }); });
    }));
    expect(Math.abs(next.scroll - first.scroll)).toBeLessThanOrEqual(1);
    expect(Math.abs(next.y - first.y)).toBeLessThanOrEqual(1);
    expect(next.href).toBe(fees + anchor);
    if (touch) await page.touchscreen.tap(first.x, first.y);
    else { await feesLink.focus(); await page.keyboard.press('Enter'); }
    await page.waitForURL(url => url.pathname === fees && url.hash === anchor, { waitUntil:'domcontentloaded' });
    await expect(page.locator('#college-section-content')).toBeFocused();
    await page.goto('/colleges', { waitUntil: 'domcontentloaded' });
    expect(await page.locator('html').evaluate(el => getComputedStyle(el).scrollBehavior)).toBe('smooth');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await page.locator('html').evaluate(el => getComputedStyle(el).scrollBehavior)).toBe('auto');
});
