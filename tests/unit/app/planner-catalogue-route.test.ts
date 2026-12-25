import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/admission-planner/catalogue/route';
import { markReadFailure } from '@/lib/db-read-context';

const mocks = vi.hoisted(() => ({ lookup: vi.fn(), limit: vi.fn() }));
vi.mock('@/services/planner-catalogue.service', () => ({ loadPlannerCatalogue: mocks.lookup }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.limit }));

function request(query: string) {
    return GET(new NextRequest(`http://localhost/api/admission-planner/catalogue?${query}`));
}

beforeEach(() => {
    vi.resetAllMocks();
    mocks.limit.mockResolvedValue({ success: true });
    mocks.lookup.mockResolvedValue({ colleges: [], missingCount: 1 });
});

describe('read-only planner catalogue route', () => {
    it('bounds input and never passes target dates or private plan content to the service', async () => {
        const response = await request('slugs=a,b&slugs=b,c,d,e&targetDate=2028-05-01&name=private');
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toBe('private, no-store');
        expect(mocks.lookup).toHaveBeenCalledExactlyOnceWith(['a', 'b', 'c', 'd']);
    });

    it('rejects invalid requests and rate-limited requests without reading the catalogue', async () => {
        expect((await request('slugs=..%2Fadmin')).status).toBe(400);
        mocks.limit.mockResolvedValueOnce({ success: false, retryAfterSeconds: 20 });
        const denied = await request('slugs=a');
        expect(denied.status).toBe(429);
        expect(denied.headers.get('retry-after')).toBe('20');
        expect(mocks.lookup).not.toHaveBeenCalled();
    });

    it('distinguishes temporarily failed reads from genuinely unavailable colleges', async () => {
        mocks.lookup.mockImplementationOnce(async () => {
            markReadFailure();
            return { colleges: [], missingCount: 1 };
        });
        expect((await request('slugs=a')).status).toBe(503);
    });
});
