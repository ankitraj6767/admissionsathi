import { describe, expect, it } from 'vitest';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { authorizeAdminMutation, isAllowedReferenceLabel, prepareAdminMutationValues, validateBulkAdminStatus } from '@/lib/auth/admin-mutation';
import { resolvePermissions, type SessionActor } from '@/lib/auth/rbac';

function actor(role: string, denied: string[] = [], extra: string[] = []): SessionActor {
    return { id: 'editor-id', name: role, email: role + '@example.invalid', roles: [role], permissions: resolvePermissions([role], extra, denied) };
}

const student = { _id: 'student-id', roles: ['student'], extraPermissions: [], deniedPermissions: [], status: 'active', email: 'student@example.invalid' };

describe('admin mutation permission policy', () => {
    it('keeps omitted role and permission fields unchanged, with safe defaults for ordinary creation', () => {
        const parsed = { name: 'Ordinary user', roles: [], extraPermissions: [], deniedPermissions: [] };
        expect(prepareAdminMutationValues(ADMIN_RESOURCES.users, { name: 'Ordinary user' }, parsed, 'update')).toEqual({ name: 'Ordinary user' });
        expect(prepareAdminMutationValues(ADMIN_RESOURCES.users, { name: 'Ordinary user' }, parsed, 'create')).toMatchObject({ roles: ['student'] });
        expect(() => prepareAdminMutationValues(ADMIN_RESOURCES.users, { roles: ['fake'] }, { roles: ['fake'] }, 'update')).toThrow();
    });

    it('blocks unauthorised grants, denials and super-admin role assignment', () => {
        const admin = actor('admin');
        for (const fields of [{ roles: ['super_admin'] }, { roles: ['admin'] }, { extraPermissions: ['roles.manage'] }, { deniedPermissions: ['college.read'] }]) {
            expect(() => authorizeAdminMutation(admin, ADMIN_RESOURCES.users, student, fields, 'update')).toThrow();
        }
        expect(() => authorizeAdminMutation(admin, ADMIN_RESOURCES.users, null, { roles: ['admin'] }, 'create')).toThrow();
        expect(() => authorizeAdminMutation(admin, ADMIN_RESOURCES.users, null, { roles: ['student'] }, 'create')).not.toThrow();
        expect(() => authorizeAdminMutation(admin, ADMIN_RESOURCES.users, student, { name: 'Updated student' }, 'update')).not.toThrow();
        expect(() => authorizeAdminMutation(actor('super_admin'), ADMIN_RESOURCES.users, student, { roles: ['content_editor'] }, 'update')).not.toThrow();
    });

    it('blocks takeover of privileged login identities and delegated managers granting permissions they lack', () => {
        const admin = actor('admin');
        const owner = { ...student, roles: ['super_admin'] };
        const staff = { ...student, roles: ['content_manager'] };
        expect(() => authorizeAdminMutation(admin, ADMIN_RESOURCES.users, owner, { email: 'replacement@example.invalid' }, 'update')).toThrow();
        expect(() => authorizeAdminMutation(admin, ADMIN_RESOURCES.users, owner, {}, 'delete')).toThrow();
        expect(() => authorizeAdminMutation(admin, ADMIN_RESOURCES.users, staff, { email: 'replacement@example.invalid' }, 'update')).toThrow();
        expect(() => authorizeAdminMutation(admin, ADMIN_RESOURCES.users, staff, { name: 'New display name' }, 'update')).not.toThrow();
        expect(() => authorizeAdminMutation(actor('content_manager', [], ['users.manage', 'roles.manage']), ADMIN_RESOURCES.users, student, { roles: ['admin'] }, 'update')).toThrow();
    });

    it('enforces distinct article and college publication permissions on create, edit, deletion and status transition', () => {
        const editor = actor('content_editor');
        const article = ADMIN_RESOURCES.articles;
        expect(() => authorizeAdminMutation(editor, article, null, { status: 'draft' }, 'create')).not.toThrow();
        for (const status of ['published', 'scheduled']) {
            expect(() => authorizeAdminMutation(editor, article, null, { status }, 'create')).toThrow();
            expect(() => authorizeAdminMutation(editor, article, { status: 'draft' }, { status }, 'update')).toThrow();
            expect(() => authorizeAdminMutation(editor, article, { status }, { title: 'Edit live' }, 'update')).toThrow();
            expect(() => authorizeAdminMutation(editor, article, { status }, {}, 'delete')).toThrow();
        }
        expect(() => authorizeAdminMutation(editor, article, { status: 'draft' }, { status: 'in_review' }, 'update')).not.toThrow();
        expect(() => authorizeAdminMutation(actor('content_manager'), article, { status: 'draft' }, { status: 'published' }, 'update')).not.toThrow();

        const collegeEditor = actor('college_manager', ['college.publish']);
        expect(() => authorizeAdminMutation(collegeEditor, ADMIN_RESOURCES.colleges, null, { status: 'draft', isVerified: true }, 'create')).toThrow();
        expect(() => authorizeAdminMutation(collegeEditor, ADMIN_RESOURCES.colleges, { status: 'draft', isVerified: false }, { status: 'draft' }, 'update')).not.toThrow();
    });

    it('accepts only declared status options and reference label paths', () => {
        expect(() => validateBulkAdminStatus(ADMIN_RESOURCES.articles, 'published')).not.toThrow();
        expect(() => validateBulkAdminStatus(ADMIN_RESOURCES.articles, 'arbitrary')).toThrow();
        expect(isAllowedReferenceLabel(ADMIN_RESOURCES, 'College', 'name')).toBe(true);
        expect(isAllowedReferenceLabel(ADMIN_RESOURCES, 'Exam', 'shortName')).toBe(true);
        expect(isAllowedReferenceLabel(ADMIN_RESOURCES, 'User', 'passwordHash')).toBe(false);
        expect(isAllowedReferenceLabel(ADMIN_RESOURCES, 'College', 'contact.email')).toBe(false);
    });
});
