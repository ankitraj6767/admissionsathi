import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import Page from '@/app/admin/catalogue-quality/imports/page';
import { requirePermissionPage } from '@/lib/auth/session';
import { getImportReview } from '@/services/admin/import-review.service';

vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: vi.fn() }));
vi.mock('@/services/admin/import-review.service', () => ({ getImportReview: vi.fn() }));

describe('verified-source review route', () => {
    it('checks permissions before database comparison', async () => {
        vi.mocked(requirePermissionPage).mockRejectedValueOnce(new Error('Forbidden'));
        await expect(Page({ searchParams: Promise.resolve({}) })).rejects.toThrow('Forbidden');
        expect(getImportReview).not.toHaveBeenCalled();
    });
    it('keeps repository source counts available when database matching is unavailable', async () => {
        vi.mocked(requirePermissionPage).mockResolvedValue({ id: 'staff', name: 'Staff', email: 'staff@example.invalid', roles: ['content_editor'], permissions: ['college.read'] });
        vi.mocked(getImportReview).mockResolvedValue(null);
        const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ cohort: '5' }) }));
        expect(getImportReview).toHaveBeenCalledWith(expect.anything(), '5');
        expect(html).toContain('184 source rows');
        expect(html).toContain('44 source rows');
        expect(html).toContain('counts are not reported');
        expect(html).not.toContain('Catalogue identity reconciliation');
        expect(html).toContain('--validate-only');
        expect(html).toContain('--database=APPROVED_DATABASE');
        expect(html).not.toContain('--apply');
    });
});
