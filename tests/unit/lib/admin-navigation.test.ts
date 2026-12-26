import { describe, expect, it } from 'vitest';
import { activeAdminHref, searchAdminNavigation, visibleAdminNavigation } from '@/lib/admin/navigation';
import { ADMIN_NAV } from '@/config/admin-nav';
import { ADMIN_RESOURCES } from '@/config/admin-resources';

describe('admin navigation visibility', () => {
    it('shows only live-permission destinations and never matches hidden entries', () => {
        const groups = visibleAdminNavigation(['exam.read']);
        const hrefs = groups.flatMap((group) => group.items.map((item) => item.href));
        expect(hrefs).toContain('/admin/exam-dates');
        expect(hrefs).toContain('/admin/exams/source-review');
        expect(activeAdminHref('/admin/exams/source-review', groups)).toBe('/admin/exams/source-review');
        expect(visibleAdminNavigation(['college.read']).flatMap(group=>group.items.map(item=>item.href))).not.toContain('/admin/exams/source-review');
        expect(hrefs).not.toContain('/admin/users');
        expect(searchAdminNavigation(groups, 'roles')).toEqual([]);
        expect(searchAdminNavigation(groups, 'exam dates').map((item) => item.href)).toEqual(['/admin/exam-dates']);
        expect(activeAdminHref('/admin/exam-dates/123', groups)).toBe('/admin/exam-dates');
        expect(activeAdminHref('/admin/users/123', groups)).toBeUndefined();
    });
    it('allows both required permission and optional any-of permissions', () => {
        const custom = [{ label: 'Test', items: [{ label: 'Combined', href: '/admin/test', icon: 'Shield', permission: 'exam.read' as const, permissionsAny: ['exam.manage' as const, 'college.read' as const] }] }];
        expect(visibleAdminNavigation(['exam.read'], custom)).toEqual([]);
        expect(visibleAdminNavigation(['college.read'], custom)).toEqual([]);
        expect(visibleAdminNavigation(['exam.read', 'college.read'], custom)).toHaveLength(1);
    });
    it('aligns each generic resource navigation item with its actual read gate', () => {
        for (const group of ADMIN_NAV) for (const item of group.items) {
            const resource = ADMIN_RESOURCES[item.href.replace('/admin/', '')];
            if (resource) expect(item.permission, item.href).toBe(resource.permissions.read);
        }
    });
    it('supports plain-text cut-off and group search', () => {
        const groups = visibleAdminNavigation(['cutoff.import', 'lead.read']);
        expect(searchAdminNavigation(groups, 'cutoff').map((item) => item.href)).toContain('/admin/cutoff-datasets');
        expect(searchAdminNavigation(groups, 'crm').map((item) => item.href)).toContain('/admin/leads');
    });
});
