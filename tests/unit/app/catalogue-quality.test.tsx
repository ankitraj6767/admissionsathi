import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import CatalogueQualityPage from '@/app/admin/catalogue-quality/page';
import { requirePermissionPage } from '@/lib/auth/session';
import { getCatalogueQuality } from '@/services/admin/catalogue-quality.service';
import type { SessionActor } from '@/lib/auth/rbac';
import { QUALITY_FLAGS, type QualityCounts } from '@/lib/catalogue-quality';

vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: vi.fn() }));
vi.mock('@/services/admin/catalogue-quality.service', () => ({ getCatalogueQuality: vi.fn() }));

const actor: SessionActor = {
    id: 'staff', name: 'Staff', email: 'staff@example.invalid',
    roles: ['content_editor'], permissions: ['college.read'],
};
const emptyCounts = {
    ...Object.fromEntries(QUALITY_FLAGS.map(({ key }) => [key, 0])),
    total: 0, needsReview: 0,
} as QualityCounts;

describe('catalogue quality workspace route', () => {
    it('checks the existing college-read permission before starting the report', async () => {
        vi.mocked(requirePermissionPage).mockRejectedValueOnce(new Error('FORBIDDEN'));
        await expect(CatalogueQualityPage({ searchParams: Promise.resolve({}) })).rejects.toThrow('FORBIDDEN');
        expect(requirePermissionPage).toHaveBeenCalledWith('college.read');
        expect(getCatalogueQuality).not.toHaveBeenCalled();
    });

    it('distinguishes an empty catalogue from a database outage', async () => {
        vi.mocked(requirePermissionPage).mockResolvedValue(actor);
        vi.mocked(getCatalogueQuality).mockResolvedValueOnce({
            counts: emptyCounts, matches: 0, rows: [], canReviewRankings: false,
        });
        const empty = renderToStaticMarkup(await CatalogueQualityPage({ searchParams: Promise.resolve({}) }));
        expect(empty).toContain('Records in scope');
        expect(empty).toContain('No records in scope.');
        expect(empty).toContain('0 matching records');
        expect(empty).not.toContain('Catalogue quality unavailable');

        vi.mocked(getCatalogueQuality).mockRejectedValueOnce(new Error('DB unavailable'));
        const unavailable = renderToStaticMarkup(await CatalogueQualityPage({ searchParams: Promise.resolve({}) }));
        expect(unavailable).toContain('Catalogue quality unavailable');
        expect(unavailable).toContain('No coverage counts are being reported.');
        expect(unavailable).not.toContain('Records in scope');
    });
});
