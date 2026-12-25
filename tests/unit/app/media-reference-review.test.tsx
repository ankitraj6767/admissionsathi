import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import Page from '@/app/admin/media/references/page';
import { requirePermissionPage } from '@/lib/auth/session';
import { getMediaReferenceInventory } from '@/services/admin/media-reference.service';
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: vi.fn() }));
vi.mock('@/services/admin/media-reference.service', () => ({ getMediaReferenceInventory: vi.fn() }));

describe('media reference review page', () => {
    it('guards permission before the inventory lookup', async () => {
        vi.mocked(requirePermissionPage).mockRejectedValueOnce(new Error('FORBIDDEN'));
        await expect(Page({ searchParams: Promise.resolve({ id: 'a'.repeat(24) }) })).rejects.toThrow('FORBIDDEN');
        expect(requirePermissionPage).toHaveBeenCalledWith('media.read');
        expect(getMediaReferenceInventory).not.toHaveBeenCalled();
    });
    it('distinguishes exact lower-bound matches, restricted and unavailable sources, and warns no safe deletion', async () => {
        vi.mocked(requirePermissionPage).mockResolvedValue({ id: 'staff', name: 'Staff', email: 'staff@example.invalid', roles: ['content_editor'], permissions: ['media.read', 'college.read'] });
        vi.mocked(getMediaReferenceInventory).mockResolvedValue({ state: 'ok', asset: { id: 'a'.repeat(24), name: 'Logo', archived: true, urlAliasCount: 2, recordedUsage: 0 }, groups: [
            { key: 'colleges', label: 'College profiles', state: 'truncated', records: [{ id: 'b', title: 'College', state: 'published', href: '/admin/colleges/b', matches: [{ path: 'logo.mediaId', kind: 'id' }] }] },
            { key: 'articles', label: 'Articles', state: 'unavailable', records: [] },
            { key: 'settings', label: 'Settings', state: 'restricted', records: [] },
        ] });
        const html = renderToStaticMarkup(await Page({ searchParams: Promise.resolve({ id: 'a'.repeat(24) }) }));
        expect(html).toContain('At least 1');
        expect(html).toContain('/admin/colleges/b');
        expect(html).toContain('logo.mediaId');
        expect(html).toContain('No counts are reported');
        expect(html).toContain('your role cannot read');
        expect(html).toContain('not a safe-delete certificate');
        expect(html).toContain('Archived library record');
    });
});
