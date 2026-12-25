import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import InventoryPage from '@/app/admin/catalogue-quality/inventory/page';
import { requirePermissionPage } from '@/lib/auth/session';
import { getCatalogueInventory } from '@/services/admin/catalogue-inventory.service';

vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: vi.fn() }));
vi.mock('@/services/admin/catalogue-inventory.service', () => ({ getCatalogueInventory: vi.fn() }));

describe('evidence inventory page', () => {
    it('guards access before starting the inventory read', async () => {
        vi.mocked(requirePermissionPage).mockRejectedValueOnce(new Error('FORBIDDEN'));
        await expect(InventoryPage()).rejects.toThrow('FORBIDDEN');
        expect(requirePermissionPage).toHaveBeenCalledWith('college.read');
        expect(getCatalogueInventory).not.toHaveBeenCalled();
    });
    it('distinguishes outages from real denominators and links to existing editor', async () => {
        vi.mocked(requirePermissionPage).mockResolvedValue({ id: 'staff', name: 'Staff', email: 'staff@example.invalid', roles: ['content_editor'], permissions: ['college.read'] });
        vi.mocked(getCatalogueInventory).mockResolvedValue([
            { key: 'rankings', title: 'Rankings', scope: 'Active rows', href: '/admin/rankings', report: null },
            { key: 'programmes', title: 'Programmes', scope: 'Active rows', href: '/admin/programmes', report: {
                total: 270, needsReview: 200, gaps: [{ key: 'missingSource', label: 'Missing source', count: 200 }],
                queue: [{ id: 'abc', title: 'Programme', href: '/admin/programmes/abc', flags: ['Missing source'] }],
            } },
        ]);
        const html = renderToStaticMarkup(await InventoryPage());
        expect(html).toContain('No counts are being reported');
        expect(html).toContain('270');
        expect(html).toContain('/admin/programmes/abc');
        expect(html).toContain('not verified ownership');
        expect(html).toContain('not counts of uniquely verified institutions');
    });
});
