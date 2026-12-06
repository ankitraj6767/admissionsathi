import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const path = '/articles/example';
const content = { name: 'article_view', path, entityType: 'article', entityId: 'fixture' };

describe('first-party client navigation batching', () => {
    const beacon = vi.fn();
    const fallback = vi.fn();
    const gtag = vi.fn();

    beforeEach(() => {
        vi.resetModules();
        vi.resetAllMocks();
        vi.stubEnv('NEXT_PUBLIC_ANALYTICS_PROVIDERS', 'first-party');
        beacon.mockReturnValue(true);
        fallback.mockResolvedValue(new Response(null, { status: 204 }));
        const storage = { getItem: () => 'fixture-local-id', setItem: vi.fn() };
        vi.stubGlobal('window', {
            location: { pathname: path },
            innerWidth: 1024,
            localStorage: storage,
            sessionStorage: storage,
            gtag,
        });
        vi.stubGlobal('navigator', { sendBeacon: beacon });
        vi.stubGlobal('document', { referrer: '' });
        vi.stubGlobal('fetch', fallback);
    });

    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it.each([true, false])('sends one batch in either effect order (%s)', async (pageFirst) => {
        const { trackPageView, trackContentView } = await import('@/lib/analytics/client');
        if (pageFirst) trackPageView(path + '?tag=syntax');
        trackContentView(content);
        if (!pageFirst) trackPageView(path + '?tag=syntax');
        await Promise.resolve();

        expect(beacon).toHaveBeenCalledTimes(1);
        const [url, blob] = beacon.mock.calls[0] as [string, Blob];
        expect(url).toBe('/api/analytics/collect');
        const body = JSON.parse(await blob.text());
        expect(body.navigation).toEqual(expect.arrayContaining([
            expect.objectContaining(content),
            expect.objectContaining({ name: 'page_view', path: path + '?tag=syntax' }),
        ]));
        expect(fallback).not.toHaveBeenCalled();
    });

    it('keeps each path as a single if effects do not refer to the same page', async () => {
        const { trackPageView, trackContentView } = await import('@/lib/analytics/client');
        trackContentView(content);
        trackPageView('/courses');
        await Promise.resolve();

        expect(beacon).toHaveBeenCalledTimes(2);
        const blobs = beacon.mock.calls.map((call) => call[1] as Blob);
        const payloads = await Promise.all(blobs.map(async (b) => JSON.parse(await b.text())));
        expect(payloads).toEqual([
            expect.objectContaining(content),
            expect.objectContaining({ name: 'page_view', path: '/courses' }),
        ]);
    });

    it('sends one keepalive batch when the beacon is refused', async () => {
        const { trackPageView, trackContentView } = await import('@/lib/analytics/client');
        beacon.mockReturnValue(false);
        trackContentView(content);
        trackPageView(path);
        await Promise.resolve();

        expect(beacon).toHaveBeenCalledTimes(1);
        expect(fallback).toHaveBeenCalledExactlyOnceWith(
            '/api/analytics/collect',
            expect.objectContaining({ method: 'POST', keepalive: true }),
        );
    });

    it('keeps click analytics immediate and optional provider semantics unchanged', async () => {
        vi.stubEnv('NEXT_PUBLIC_ANALYTICS_PROVIDERS', 'ga');
        const { track, trackPageView, trackContentView } = await import('@/lib/analytics/client');
        trackContentView(content);
        trackPageView(path);
        track({ name: 'brochure_download' });
        expect(gtag).toHaveBeenCalledTimes(3);

        await Promise.resolve();
        expect(beacon).toHaveBeenCalledTimes(1);
        const payload = JSON.parse(await (beacon.mock.calls[0]?.[1] as Blob).text());
        expect(payload).toEqual(expect.objectContaining(content));
    });
});
