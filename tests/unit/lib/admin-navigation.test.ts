import { describe, expect, it } from 'vitest';
import { activeAdminContext, activeAdminHref, adminWorkspaceShortcuts, searchAdminNavigation, visibleAdminNavigation } from '@/lib/admin/navigation';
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
    it('uses only visible menu labels for nested route context, never private record IDs', () => {
        const groups = visibleAdminNavigation(['exam.read']);
        expect(activeAdminContext('/admin/exams/source-review', groups)).toMatchObject({ group: 'Catalogue', item: { label: 'Exam source review' } });
        expect(activeAdminContext('/admin/exams/synthetic-record-id', groups)).toMatchObject({ group: 'Catalogue', item: { label: 'Exams' } });
        expect(activeAdminContext('/admin/leads/private-id', groups)).toBeUndefined();
    });
    it('prioritizes accessible work and supports specialized roles without exposing unauthorized destinations', () => {
        const shortcuts = adminWorkspaceShortcuts(visibleAdminNavigation(['lead.read', 'college.read', 'exam.read', 'counselling.read', 'users.read']));
        expect(shortcuts.map(item => item.href)).toEqual(['/admin/leads', '/admin/catalogue-quality', '/admin/counselling', '/admin/exams']);
        const settingsOnly = adminWorkspaceShortcuts(visibleAdminNavigation(['settings.manage']));
        expect(settingsOnly.map(item => item.href)).toEqual(['/admin/settings']);
        expect(adminWorkspaceShortcuts(visibleAdminNavigation([]))).toEqual([]);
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
