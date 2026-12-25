import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ build: vi.fn(), share: vi.fn(), rate: vi.fn(), log: vi.fn() }));
vi.mock('@/services/comparison.service', () => ({
    buildComparison: mocks.build, getComparisonByShareId: mocks.share,
    formatComparisonValue: (_label: string, value: unknown) => String(value ?? 'Not reported'),
}));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.rate, RATE_LIMITS: {} }));
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.log } }));
import { GET } from '@/app/api/compare/pdf/route';

beforeEach(() => {
    vi.resetAllMocks();
    mocks.rate.mockResolvedValue({ success: true });
    mocks.build.mockResolvedValue({ colleges: [{ name: 'Public College', slug: 'public-college', id: 'PRIVATE_CATALOGUE_ID' }], rows: [{ label: 'Location', group: 'Basics', values: ['Delhi'] }] });
});
describe('comparison public PDF export', () => {
    it('derives PDF only from selected published slugs; does not embed share token, record title or owner identifier', async () => {
        mocks.share.mockResolvedValue({ collegeSlugs: ['public-college'], title: 'PRIVATE_TITLE', user: 'PRIVATE_OWNER', shareId: 'PRIVATE_SHARE_TOKEN', anonymousId: 'PRIVATE_ANON' });
        const response = await GET(new NextRequest('https://admissionsathi.test/api/compare/pdf?share=PRIVATE_SHARE_TOKEN'));
        expect(response.status).toBe(200);
        expect(response.headers.get('cache-control')).toContain('no-store');
        expect(response.headers.get('referrer-policy')).toBe('no-referrer');
        expect(response.headers.get('content-disposition')).toContain('public-college.pdf');
        expect(mocks.build).toHaveBeenCalledWith(['public-college']);
        const pdf = Buffer.from(await response.arrayBuffer()).toString('latin1');
        expect(pdf).toContain('%PDF-1.4');
        expect(pdf).toContain('Public College');
        for (const marker of ['PRIVATE_TITLE','PRIVATE_OWNER','PRIVATE_SHARE_TOKEN','PRIVATE_ANON','PRIVATE_CATALOGUE_ID']) expect(pdf).not.toContain(marker);
    });
    it('returns same unavailable error for unreadable share and does not attempt to build a PDF', async () => {
        mocks.share.mockResolvedValue(null);
        const response = await GET(new NextRequest('https://admissionsathi.test/api/compare/pdf?share=unavailable'));
        expect(response.status).toBe(404);
        expect(await response.json()).toEqual({ error: 'This comparison share is unavailable.' });
        expect(response.headers.get('cache-control')).toContain('no-store');
        expect(mocks.build).not.toHaveBeenCalled();
    });
    it('preserves explicit direct public slug PDF export without share lookup', async () => {
        const response = await GET(new NextRequest('https://admissionsathi.test/api/compare/pdf?slugs=public-college&share=unavailable'));
        expect(response.status).toBe(200);
        expect(mocks.share).not.toHaveBeenCalled();
        expect(mocks.build).toHaveBeenCalledWith(['public-college']);
    });
    it('logs no raw token/error detail on rendering failure', async () => {
        mocks.share.mockRejectedValue(new Error('PRIVATE_SHARE_TOKEN'));
        const response = await GET(new NextRequest('https://admissionsathi.test/api/compare/pdf?share=unavailable'));
        expect(response.status).toBe(500);
        expect(JSON.stringify(mocks.log.mock.calls)).not.toContain('PRIVATE');
    });
});
