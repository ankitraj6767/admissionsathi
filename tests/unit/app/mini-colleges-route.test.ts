import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/colleges/mini/route';
import { markReadFailure } from '@/lib/db-read-context';

const mocks = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock('@/services/mini-college.service', () => ({ getMiniColleges: mocks.lookup }));

const request = (query = '') => GET(new NextRequest(`http://localhost/api/colleges/mini?${query}`));

beforeEach(() => {
    mocks.lookup.mockReset();
    mocks.lookup.mockResolvedValue([]);
});

describe('explicit mini college selection API', () => {
    it('does not read featured starters for an empty tray or invalid selection', async () => {
        expect(await (await request()).json()).toEqual({ colleges: [] });
        expect(await (await request('slugs=')).json()).toEqual({ colleges: [] });
        const invalid = await request('slugs=..%2Fadmin');
        expect(invalid.status).toBe(400);
        expect(invalid.headers.get('cache-control')).toBe('no-store');
        expect(mocks.lookup).not.toHaveBeenCalled();
    });

    it('canonically deduplicates and bounds valid explicit slugs, including repeated query fields', async () => {
        const response = await request('slugs=alpha,beta,alpha,../admin&slugs=gamma,delta,epsilon');
        expect(response.status).toBe(200);
        expect(mocks.lookup).toHaveBeenCalledExactlyOnceWith(['alpha', 'beta', 'gamma', 'delta']);
        expect(await response.json()).toEqual({ colleges: [] });
    });

    it('reports read failure as unavailable, never a healthy empty result or cacheable fallback', async () => {
        mocks.lookup.mockImplementationOnce(async () => {
            markReadFailure();
            return [{ slug: 'fallback-should-not-be-advertised' }];
        });
        const response = await request('slugs=alpha');
        expect(response.status).toBe(503);
        expect(response.headers.get('cache-control')).toBe('no-store');
        expect(await response.json()).toMatchObject({ colleges: [], unavailable: true });
    });
});
