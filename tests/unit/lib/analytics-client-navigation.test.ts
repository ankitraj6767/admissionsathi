import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAX_ANALYTICS_BATCH_EVENTS } from '@/lib/analytics/events';

const path = '/articles/example';
const content = { name: 'article_view', path, entityType: 'article', entityId: 'fixture' };

describe('first-party client batching', () => {
    const beacon = vi.fn();
    const fallback = vi.fn();
    const gtag = vi.fn();
    let page: EventTarget & { referrer: string; visibilityState: string };
    let browser: EventTarget;

    beforeEach(() => {
        vi.resetModules();
        vi.resetAllMocks();
        vi.useFakeTimers();
        vi.stubEnv('NEXT_PUBLIC_ANALYTICS_PROVIDERS', 'first-party');
        beacon.mockReturnValue(true);
        fallback.mockResolvedValue(new Response(null, { status: 204 }));
        const storage = { getItem: () => 'fixture-local-id', setItem: vi.fn() };
        browser = Object.assign(new EventTarget(), {
            location: { pathname: path },
            innerWidth: 1024,
            localStorage: storage,
            sessionStorage: storage,
            gtag,
        });
        page = Object.assign(new EventTarget(), { referrer: '', visibilityState: 'visible' });
        vi.stubGlobal('window', browser);
        vi.stubGlobal('navigator', { sendBeacon: beacon });
        vi.stubGlobal('document', page);
        vi.stubGlobal('fetch', fallback);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it('skips first-party writes for a crawler without suppressing browser views', async () => {
        const { trackPageView, trackContentView, flushFirstParty } = await import('@/lib/analytics/client');
        vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1)', sendBeacon: beacon });
        trackPageView(path);
        trackContentView(content);
        flushFirstParty();
        expect(beacon).not.toHaveBeenCalled();
        expect(fallback).not.toHaveBeenCalled();
        vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 Chrome/120.0', sendBeacon: beacon });
        trackPageView(path);
        flushFirstParty();
        expect(beacon).toHaveBeenCalledTimes(1);
    });

    it.each([true, false])('sends one batch in either effect order (%s)', async (pageFirst) => {
        const { trackPageView, trackContentView } = await import('@/lib/analytics/client');
        if (pageFirst) trackPageView(path + '?tag=syntax');
        trackContentView(content);
        if (!pageFirst) trackPageView(path + '?tag=syntax');
        expect(beacon).not.toHaveBeenCalled();
        vi.advanceTimersByTime(15_000);

        expect(beacon).toHaveBeenCalledTimes(1);
        const [url, blob] = beacon.mock.calls[0] as [string, Blob];
        expect(url).toBe('/api/analytics/collect');
        const body = JSON.parse(await blob.text());
        expect(body.events).toEqual(expect.arrayContaining([
            expect.objectContaining(content),
            expect.objectContaining({ name: 'page_view', path }),
        ]));
        expect(fallback).not.toHaveBeenCalled();
    });

    it('never sends raw visitor queries, query-string paths, or search identifiers to analytics', async () => {
        vi.stubEnv('NEXT_PUBLIC_ANALYTICS_PROVIDERS', 'first-party,ga');
        const { track, trackPageView, flushFirstParty } = await import('@/lib/analytics/client');
        page.referrer = 'https://example.com/search?q=private-secret';
        trackPageView('/search?q=private-secret#private-fragment');
        track({ name: 'search', properties: { term: 'private-secret', results: 0, scope: 'autocomplete' }, path: '/search?q=private-secret' });
        track({ name: 'search_result_click', properties: { term: 'private-secret', type: 'college', url: 'https://example.com/private-secret' } });
        flushFirstParty();
        const raw = await (beacon.mock.calls[0]?.[1] as Blob).text();
        expect(raw).not.toContain('private-secret');
        expect(raw).not.toContain('private-fragment');
        const { events } = JSON.parse(raw);
        expect(events[0]).toMatchObject({ path: '/search', referrer: 'https://example.com' });
        expect(events[1]).toEqual({ name: 'search', properties: { term: 'Other search', results: 0, scope: 'autocomplete' } });
        expect(events[2]).toEqual({ name: 'search_result_click', properties: { term: 'Other search', type: 'college' } });
        expect(JSON.stringify(gtag.mock.calls)).not.toContain('private-secret');
    });

    it('strips public intake reference and identities before first-party and configured provider transport', async () => {
        vi.stubEnv('NEXT_PUBLIC_ANALYTICS_PROVIDERS', 'first-party,ga');
        const { track, flushFirstParty } = await import('@/lib/analytics/client');
        track({ name: 'booking_created', path: '/book-counselling?PRIVATE_TOKEN', entityId: 'PRIVATE_ID', properties: { type: 'college', reference: 'PRIVATE_REF' } });
        track({ name: 'counselling_form_submit', properties: { source: 'homepage_counselling_form', reference: 'PRIVATE_LEAD', phone: '9876543210' } });
        flushFirstParty();
        const raw = await (beacon.mock.calls[0]?.[1] as Blob).text();
        expect(JSON.parse(raw).events).toEqual([{ name: 'booking_created', properties: { type: 'college' } }, { name: 'counselling_form_submit', properties: { source: 'homepage_counselling_form' } }]);
        expect(raw).not.toContain('PRIVATE');
        expect(JSON.stringify(gtag.mock.calls)).not.toContain('PRIVATE');
        expect(JSON.stringify(gtag.mock.calls)).not.toContain('9876543210');
    });

    it('strips exact shortlist selections before first-party and optional provider transport', async () => {
        vi.stubEnv('NEXT_PUBLIC_ANALYTICS_PROVIDERS', 'first-party,ga');
        const { track, flushFirstParty } = await import('@/lib/analytics/client');
        track({ name: 'college_compare', path: '/colleges?colleges=PRIVATE_SELECTION', properties: { slug: 'PRIVATE_SELECTION', count: 2 } });
        track({ name: 'college_save', entityId: 'PRIVATE_ID', properties: { slug: 'PRIVATE_SELECTION', note: 'PRIVATE_NOTE' } });
        flushFirstParty();
        const raw = await (beacon.mock.calls[0]?.[1] as Blob).text();
        expect(JSON.parse(raw).events).toEqual([{ name: 'college_compare', properties: { count: 2 } }, { name: 'college_save', properties: { type: 'college' } }]);
        expect(raw).not.toContain('PRIVATE');
        expect(JSON.stringify(gtag.mock.calls)).not.toContain('PRIVATE');
    });

    it('batches interactions and views across client-side navigations', async () => {
        const { trackPageView, trackContentView, track } = await import('@/lib/analytics/client');
        trackContentView(content);
        vi.advanceTimersByTime(1_000);
        trackPageView('/courses');
        track({ name: 'search', properties: { term: 'architecture' } });
        vi.advanceTimersByTime(14_000);

        expect(beacon).toHaveBeenCalledTimes(1);
        const body = JSON.parse(await (beacon.mock.calls[0]?.[1] as Blob).text());
        expect(body.events).toEqual([
            expect.objectContaining(content),
            expect.objectContaining({ name: 'page_view', path: '/courses' }),
            expect.objectContaining({ name: 'search', properties: { term: 'Architecture' } }),
        ]);
    });

    it('sends three navigations six seconds apart in one ordered request', async () => {
        const { trackPageView } = await import('@/lib/analytics/client');
        trackPageView('/courses');
        vi.advanceTimersByTime(6_000);
        trackPageView('/courses/bca');
        vi.advanceTimersByTime(6_000);
        trackPageView('/colleges/course/bca');
        expect(beacon).not.toHaveBeenCalled();
        vi.advanceTimersByTime(3_000);
        expect(beacon).toHaveBeenCalledTimes(1);
        const body = JSON.parse(await (beacon.mock.calls[0]?.[1] as Blob).text());
        expect(body.events.map((event: { path: string }) => event.path)).toEqual([
            '/courses', '/courses/bca', '/colleges/course/bca',
        ]);
    });

    it('does not track login, dashboard or ambiguous path variants as page views', async () => {
        const { trackPageView, flushFirstParty } = await import('@/lib/analytics/client');
        for (const path of ['/login', '/dashboard', '/admin/users/private-id', '/%61dmin', '/%2561dmin', '/compare-colleges?share=secret', '/college-match?budget=123456', 'https://external.example', '/articles/../admin']) trackPageView(path);
        flushFirstParty();
        expect(beacon).not.toHaveBeenCalled();
        expect(gtag).not.toHaveBeenCalled();
    });

    it.each(['/admin/users/private-id', '/college-match'])('suppresses private current path %s, optional providers, UTM storage, and queued public views', async (privatePath) => {
        vi.stubEnv('NEXT_PUBLIC_ANALYTICS_PROVIDERS', 'first-party,ga,gtm,meta');
        const { track, trackPageView, trackContentView, captureUtm, flushFirstParty } = await import('@/lib/analytics/client');
        trackPageView(path);
        gtag.mockClear();
        const fbq = vi.fn(), dataLayer: unknown[] = [];
        const storage = { getItem: vi.fn(), setItem: vi.fn() };
        Object.assign(browser, { location: { pathname: privatePath, search: '?utm_source=private&budget=123456' }, fbq, dataLayer, sessionStorage: storage, localStorage: storage });
        trackPageView(path);
        track({ name: 'search', properties: { term: 'Delhi' } });
        trackContentView(content);
        expect(captureUtm()).toEqual({});
        flushFirstParty();
        vi.advanceTimersByTime(15_000);
        expect(beacon).not.toHaveBeenCalled();
        expect(gtag).not.toHaveBeenCalled();
        expect(fbq).not.toHaveBeenCalled();
        expect(dataLayer).toHaveLength(0);
        expect(storage.getItem).not.toHaveBeenCalled();
        expect(storage.setItem).not.toHaveBeenCalled();
    });

    it('drops explicit private payload paths even when current page is public', async () => {
        const { track, trackContentView, flushFirstParty } = await import('@/lib/analytics/client');
        track({ name: 'search', path: '/%61dmin/users/private-id', properties: { term: 'Delhi' } });
        trackContentView({ ...content, path: '/dashboard/saved' });
        flushFirstParty();
        expect(beacon).not.toHaveBeenCalled();
    });

    it('sends one keepalive batch when the beacon is refused', async () => {
        const { trackPageView, trackContentView } = await import('@/lib/analytics/client');
        beacon.mockReturnValue(false);
        trackContentView(content);
        trackPageView(path);
        vi.advanceTimersByTime(15_000);

        expect(beacon).toHaveBeenCalledTimes(1);
        expect(fallback).toHaveBeenCalledExactlyOnceWith(
            '/api/analytics/collect',
            expect.objectContaining({ method: 'POST', keepalive: true }),
        );
    });

    it('sends optional providers immediately and first-party only when enabled or counting content', async () => {
        vi.stubEnv('NEXT_PUBLIC_ANALYTICS_PROVIDERS', 'ga');
        const { track, trackPageView, trackContentView } = await import('@/lib/analytics/client');
        trackContentView(content);
        trackPageView(path);
        track({ name: 'brochure_download' });
        expect(gtag).toHaveBeenCalledTimes(3);

        vi.advanceTimersByTime(15_000);
        expect(beacon).toHaveBeenCalledTimes(1);
        const payload = JSON.parse(await (beacon.mock.calls[0]?.[1] as Blob).text());
        expect(payload).toEqual(expect.objectContaining(content));
    });

    it('flushes pending events once when a tab is hidden, then accepts more events', async () => {
        const { trackPageView } = await import('@/lib/analytics/client');
        trackPageView(path);
        page.visibilityState = 'hidden';
        page.dispatchEvent(new Event('visibilitychange'));
        browser.dispatchEvent(new Event('pagehide'));
        vi.advanceTimersByTime(15_000);
        expect(beacon).toHaveBeenCalledTimes(1);

        page.visibilityState = 'visible';
        trackPageView('/colleges');
        browser.dispatchEvent(new Event('pagehide'));
        expect(beacon).toHaveBeenCalledTimes(2);
    });

    it('flushes at the maximum batch size before starting a new batch', async () => {
        const { trackPageView } = await import('@/lib/analytics/client');
        for (let i = 0; i < MAX_ANALYTICS_BATCH_EVENTS; i += 1) trackPageView(`/courses/${i}`);
        expect(beacon).toHaveBeenCalledTimes(1);
        const body = JSON.parse(await (beacon.mock.calls[0]?.[1] as Blob).text());
        expect(body.events).toHaveLength(MAX_ANALYTICS_BATCH_EVENTS);

        trackPageView('/colleges');
        vi.advanceTimersByTime(15_000);
        expect(beacon).toHaveBeenCalledTimes(2);
    });
});
