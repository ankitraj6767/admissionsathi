import { describe, expect, it } from 'vitest';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { adminStatusField, adminBulkOptions, adminServerSort, normalizeAdminListQuery } from '@/lib/admin/list-controls';

describe('admin list controls', () => {
    it('allowlists actual visible sorts and applies stable global tie-break', () => {
        const resource = ADMIN_RESOURCES.reviews;
        const safe = normalizeAdminListQuery(resource, { sort: 'ratings.overall', order: 'desc', page: 3 });
        expect(adminServerSort(resource, safe)).toEqual({ 'ratings.overall': -1, _id: 1 });
        const hostile = normalizeAdminListQuery(resource, { sort: 'authorIpHash', status: 'arbitrary', q: 'x'.repeat(150), page: Infinity });
        expect(hostile.sort).toBeUndefined();
        expect(hostile.status).toBeUndefined();
        expect(hostile.q).toHaveLength(120);
        expect(hostile.page).toBe(1);
        expect(adminServerSort(resource, hostile)).toEqual({ createdAt: -1, _id: 1 });
    });
    it('uses model moderation status while preventing nonfunctional generic bulk changes', () => {
        expect(adminStatusField(ADMIN_RESOURCES.reviews)).toMatchObject({ field: 'moderationStatus' });
        expect(normalizeAdminListQuery(ADMIN_RESOURCES.reviews, { status: 'approved' }).status).toBe('approved');
        expect(adminBulkOptions(ADMIN_RESOURCES.reviews)).toEqual([]);
        expect(adminBulkOptions(ADMIN_RESOURCES.users)).toEqual([]);
        expect(adminBulkOptions(ADMIN_RESOURCES.rankings)).toContain('active');
        expect(adminStatusField(ADMIN_RESOURCES['contact-submissions'])).toBeUndefined();
    });
});
