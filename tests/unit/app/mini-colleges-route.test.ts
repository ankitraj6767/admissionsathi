import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/colleges/mini/route';
import { markReadFailure } from '@/lib/db-read-context';

const mocks = vi.hoisted(() => ({ lookup: vi.fn(), limit: vi.fn() }));
vi.mock('@/services/mini-college.service', () => ({ getMiniColleges: mocks.lookup }));

vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.limit }));

const request = (query = '') => GET(new NextRequest(`http://localhost/api/colleges/mini?${query}`));

beforeEach(() => {
    mocks.limit.mockReset();
    mocks.limit.mockResolvedValue({ success: true });
    mocks.lookup.mockReset();
    mocks.lookup.mockResolvedValue([]);
});

describe('explicit mini college selection API', () => {
    it('does not read featured starters for an empty tray or invalid selection', async () => {
        expect(await (await request()).json()).toEqual({ colleges: [] });
        expect(await (await request('slugs=')).json()).toEqual({ colleges: [] });
        const invalid = await request('slugs=..%2Fadmin');
        expect(invalid.status).toBe(400);
        expect(invalid.headers.get('cache-control')).toBe('private, no-store');
        expect(mocks.lookup).not.toHaveBeenCalled();
    });

    it('canonically deduplicates and bounds valid explicit slugs, including repeated query fields', async () => {
        const response = await request('slugs=alpha,beta,alpha,../admin&slugs=gamma,delta,epsilon');
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('private, no-store');
        expect(response.headers.get('referrer-policy')).toBe('no-referrer');
        expect(response.headers.get('x-content-type-options')).toBe('nosniff');
        expect(mocks.limit).toHaveBeenCalledExactlyOnceWith({ key: 'colleges:mini', limit: 60, windowSeconds: 60 });
        expect(mocks.lookup).toHaveBeenCalledExactlyOnceWith(['alpha', 'beta', 'gamma', 'delta']);
        expect(await response.json()).toEqual({ colleges: [] });
    });

    it('rejects extra query fields and oversized selections before any lookup', async () => {
        for (const query of ['slugs=alpha&private=value', 'slugs=' + 'x'.repeat(4097), Array(41).fill('slugs=alpha').join('&')]) {
            const response = await request(query);
            expect(response.status).toBe(400);
            expect(response.headers.get('cache-control')).toBe('private, no-store');
            expect(await response.json()).toEqual({ error: 'Invalid college selection.' });
        }
        expect(mocks.lookup).not.toHaveBeenCalled();
        expect(mocks.limit).not.toHaveBeenCalled();
    });

    it('honors the rate limiter without reading or caching a selection', async () => {
        mocks.limit.mockResolvedValueOnce({ success: false, retryAfterSeconds: 42 });
        const response = await request('slugs=alpha');
        expect(response.status).toBe(429);
        expect(response.headers.get('retry-after')).toBe('42');
        expect(response.headers.get('cache-control')).toBe('private, no-store');
        expect(mocks.lookup).not.toHaveBeenCalled();
    });

    it('checks current visibility on repeat requests rather than serving previous results', async () => {
        mocks.lookup.mockResolvedValueOnce([{ slug: 'alpha' }]).mockResolvedValueOnce([]);
        expect(await (await request('slugs=alpha')).json()).toEqual({ colleges: [{ slug: 'alpha' }] });
        expect(await (await request('slugs=alpha')).json()).toEqual({ colleges: [] });
        expect(mocks.lookup).toHaveBeenCalledTimes(2);
    });

    it('reports read failure as unavailable, never a healthy empty result or cacheable fallback', async () => {
        mocks.lookup.mockImplementationOnce(async () => {
            markReadFailure();
            return [{ slug: 'fallback-should-not-be-advertised' }];
        });
        const response = await request('slugs=alpha');
        expect(response.status).toBe(503);
        expect(response.headers.get('cache-control')).toBe('private, no-store');
        expect(await response.json()).toMatchObject({ colleges: [], unavailable: true });
    });
});
