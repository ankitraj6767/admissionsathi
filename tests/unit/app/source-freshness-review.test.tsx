import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import Page from '@/app/admin/catalogue-quality/freshness/page';
import { requirePermissionPage } from '@/lib/auth/session';
import { getSourceFreshness, permittedSourceFamilies } from '@/services/admin/source-freshness.service';
import { SOURCE_FAMILIES } from '@/lib/admin/source-freshness';

vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: vi.fn() }));
vi.mock('@/services/admin/source-freshness.service', () => ({ getSourceFreshness: vi.fn(), permittedSourceFamilies: vi.fn() }));
describe('source freshness review page', () => {
    it('guards the route before reading source data', async () => {
        vi.mocked(requirePermissionPage).mockRejectedValueOnce(new Error('FORBIDDEN'));
        await expect(Page({ searchParams: Promise.resolve({}) })).rejects.toThrow('FORBIDDEN');
        expect(getSourceFreshness).not.toHaveBeenCalled();
    });
    it('distinguishes an inspected subset and exact source/editor links from independent verification', async () => {
        vi.mocked(requirePermissionPage).mockResolvedValue({ id: 'staff', name: 'Staff', email: 'staff@example.invalid', roles: ['content_editor'], permissions: ['college.read'] });
        vi.mocked(permittedSourceFamilies).mockReturnValue([SOURCE_FAMILIES[0]]);
        vi.mocked(getSourceFreshness).mockResolvedValueOnce({
            inspected: 600, truncated: true, matches: 1, counts: { review: 1, overdue: 1, undated: 0, 'no-gaps': 599, all: 600 },
            rows: [{ id: 'record', title: 'Programme', context: 'Admission state unknown', href: '/admin/programmes/record', status: 'active',
                date: { state: 'overdue', day: '2025-12-01', ageDays: 390 }, gaps: ['Recheck due'], overdue: true, undated: false,
                links: [{ label: 'Programme source', href: 'https://official.edu/programmes' }] }],
        });
        const text = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }));
        expect(text).toContain('subset counts');
        expect(text).toContain('not official validity deadlines');
        expect(text).toContain('/admin/programmes/record');
        expect(text).toContain('https://official.edu/programmes');
        expect(text).toContain('Recheck due');
        vi.mocked(getSourceFreshness).mockResolvedValueOnce(null);
        expect(renderToStaticMarkup(await Page({ searchParams: Promise.resolve({}) }))).toContain('No review counts are reported');
    });
});
