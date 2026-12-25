import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/search/suggest/route';
import { markReadFailure } from '@/lib/db-read-context';

const mocks = vi.hoisted(() => ({ search: vi.fn(), log: vi.fn(), limit: vi.fn() }));

vi.mock('@/services/search.service', () => ({ globalSearch: mocks.search, logSearchQuery: mocks.log }));
vi.mock('@/lib/rate-limit', () => ({ RATE_LIMITS: { search: {} }, rateLimit: mocks.limit }));

function suggest(query: string) {
    return GET(new NextRequest(`http://localhost/api/search/suggest?${query}`));
}

describe('autocomplete caching', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.search.mockImplementation(async (term: string) => ({ term, groups: [], total: 0, tookMs: 1 }));
        mocks.limit.mockResolvedValue({ success: true });
    });

    it('shares a concurrent lookup and keeps logging requests private and individually counted', async () => {
        const [publicResponse, first, second] = await Promise.all([
            suggest('q=college&types=college,course'),
            suggest('q=College&types=course,college&log=1&aid=one'),
            suggest('q=COLLEGE&types=college,course&log=1&aid=two'),
        ]);
        expect(mocks.search).toHaveBeenCalledTimes(1);
        expect(mocks.limit).toHaveBeenCalledTimes(3);
        expect(publicResponse.headers.get('cache-control')).toBe('public, max-age=20, s-maxage=60');
        expect(first.headers.get('cache-control')).toMatch(/^private/);
        expect(second.headers.get('cache-control')).toMatch(/^private/);
        expect(await first.json()).toMatchObject({ term: 'College' });
        expect(await second.json()).toMatchObject({ term: 'COLLEGE' });
        expect(mocks.log.mock.calls.map(([event]) => event.anonymousId)).toEqual(['one', 'two']);
    });

    it('retries after a handled database outage and only caches the recovered result', async () => {
        mocks.search.mockImplementationOnce(async (term: string) => {
            markReadFailure();
            return { term, groups: [], total: 0, tookMs: 1 };
        });
        expect((await suggest('q=recovery')).headers.get('cache-control')).toBe('no-store');
        expect((await suggest('q=recovery')).headers.get('cache-control')).toContain('s-maxage=60');
        expect(mocks.search).toHaveBeenCalledTimes(2);
    });

    it('labels an unavailable search without logging a false zero-result event', async () => {
        mocks.search.mockImplementationOnce(async (term: string) => {
            markReadFailure();
            return { term, groups: [], total: 0, tookMs: 1 };
        });
        const response = await suggest('q=outage&log=1&aid=one');
        expect(await response.json()).toMatchObject({ unavailable: true, total: 0 });
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(mocks.log).not.toHaveBeenCalled();
    });

    it('checks the rate limit on every origin request before consulting the recent results', async () => {
        await suggest('q=rate-limited');
        mocks.limit.mockResolvedValueOnce({ success: false, retryAfterSeconds: 42 });
        const response = await suggest('q=rate-limited');
        expect(response.status).toBe(429);
        expect(response.headers.get('retry-after')).toBe('42');
        expect(mocks.search).toHaveBeenCalledTimes(1);
    });
});
