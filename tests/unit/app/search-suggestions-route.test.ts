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

    it('shares a concurrent lookup and keeps legacy logging requests uncached and individually counted without visitor IDs', async () => {
        const [publicResponse, first, second] = await Promise.all([
            suggest('q=college&types=college,course'),
            suggest('q=College&types=course,college&log=1&aid=one'),
            suggest('q=COLLEGE&types=college,course&log=1&aid=two'),
        ]);
        expect(mocks.search).toHaveBeenCalledTimes(1);
        expect(mocks.limit).toHaveBeenCalledTimes(3);
        expect(publicResponse.headers.get('cache-control')).toBe('public, max-age=20, s-maxage=60');
        expect(first.headers.get('cache-control')).toBe('no-store');
        expect(second.headers.get('cache-control')).toBe('no-store');
        expect(await first.json()).toMatchObject({ term: 'College' });
        expect(await second.json()).toMatchObject({ term: 'COLLEGE' });
        expect(mocks.log.mock.calls).toEqual([[{ term: 'College', resultCount: 0, scope: 'autocomplete' }], [{ term: 'College', resultCount: 0, scope: 'autocomplete' }]]);
    });

    it('retries after a handled database outage and only caches the recovered result', async () => {
        mocks.search.mockImplementationOnce(async (term: string) => {
            markReadFailure();
            return { term, groups: [], total: 0, tookMs: 1 };
        });
        expect((await suggest('q=JEE+Main')).headers.get('cache-control')).toBe('no-store');
        expect((await suggest('q=JEE+Main')).headers.get('cache-control')).toContain('s-maxage=60');
        expect(mocks.search).toHaveBeenCalledTimes(2);
    });

    it('never caches or logs arbitrary query text or a supplied visitor ID', async () => {
        const query = new URLSearchParams({ q: 'student@example.com', log: '1', aid: 'private-identifier' });
        const first = await suggest(query.toString());
        const second = await suggest(query.toString());
        expect(first.headers.get('cache-control')).toBe('no-store');
        expect(second.headers.get('cache-control')).toBe('no-store');
        expect(mocks.search).toHaveBeenCalledTimes(2);
        expect(await first.json()).toMatchObject({ term: 'student@example.com' });
        expect(mocks.log.mock.calls).toEqual([[{ term: 'Other search', resultCount: 0, scope: 'autocomplete' }], [{ term: 'Other search', resultCount: 0, scope: 'autocomplete' }]]);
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

    it('never caches a full URL containing extra, repeated or arbitrary type query parameters', async () => {
        for (const query of [
            'q=NEET+UG&email=student%40example.com',
            'q=NEET+UG&q=student%40example.com',
            'q=NEET+UG&types=college,private-identifier',
            'q=NEET+UG&types=college&types=private-identifier',
            'q=NEET+UG&types=college,college',
        ]) {
            expect((await suggest(query)).headers.get('cache-control')).toBe('no-store');
        }
    });

    it('does not reuse an explicitly unavailable result, even without a handled read marker', async () => {
        mocks.search.mockImplementationOnce(async (term: string) => ({ term, groups: [], total: 0, tookMs: 1, unavailable: true }));
        const first = await suggest('q=B.Pharm');
        expect(await first.json()).toMatchObject({ unavailable: true });
        expect(first.headers.get('cache-control')).toBe('no-store');
        const second = await suggest('q=B.Pharm');
        expect(second.headers.get('cache-control')).toContain('s-maxage=60');
        expect(mocks.search).toHaveBeenCalledTimes(2);
    });

    it('checks the rate limit on every origin request before consulting the recent results', async () => {
        await suggest('q=MBA');
        mocks.limit.mockResolvedValueOnce({ success: false, retryAfterSeconds: 42 });
        const response = await suggest('q=MBA');
        expect(response.status).toBe(429);
        expect(response.headers.get('retry-after')).toBe('42');
        expect(mocks.search).toHaveBeenCalledTimes(1);
    });
});
