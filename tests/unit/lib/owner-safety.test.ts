import { describe, expect, it } from 'vitest';
import { changesLoginEmail, requiresRetainedOwner } from '@/lib/auth/owner-safety';
import { authorizeAdminMutation } from '@/lib/auth/admin-mutation';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { resolvePermissions } from '@/lib/auth/rbac';

const id = '6a647bb04a9a6303e5d22078';
const owner = { _id: id, roles: ['super_admin'], status: 'active', email: 'owner@example.invalid', deniedPermissions: [] };
const actor = { id, name: 'Owner', email: owner.email, roles: ['super_admin'], permissions: resolvePermissions(['super_admin']) };

describe('owner recovery safety', () => {
    it.each([
        { roles: ['admin'] }, { status: 'suspended' }, { status: 'pending' },
        { deniedPermissions: ['roles.manage'] }, { deniedPermissions: ['users.read'] },
        { deniedPermissions: ['users.manage'] }, { email: 'changed@example.invalid' },
    ])('requires retained owner fence for recovery-risk patch %#', (patch) => {
        expect(requiresRetainedOwner(owner, patch, 'update')).toBe(true);
    });
    it('fences deletion but does not fence unrelated edits or ordinary users', () => {
        expect(requiresRetainedOwner(owner, {}, 'delete')).toBe(true);
        expect(requiresRetainedOwner(owner, { name: 'Renamed', status: 'active' }, 'update')).toBe(false);
        expect(requiresRetainedOwner({ ...owner, roles: ['student'] }, { status: 'suspended' }, 'update')).toBe(false);
        expect(requiresRetainedOwner(owner, { deniedPermissions: ['college.publish'] }, 'update')).toBe(false);
        expect(changesLoginEmail(owner, { email: ' OWNER@example.invalid ' })).toBe(false);
    });
    it('forbids generic self-login changes, deletion, demotion and suspension', () => {
        for (const patch of [{ email: 'other@example.invalid' }, { roles: ['admin'] }, { status: 'suspended' }, { deniedPermissions: ['roles.manage'] }]) {
            expect(() => authorizeAdminMutation(actor, ADMIN_RESOURCES.users, owner, patch, 'update')).toThrow();
        }
        expect(() => authorizeAdminMutation(actor, ADMIN_RESOURCES.users, owner, {}, 'delete')).toThrow();
        expect(() => authorizeAdminMutation(actor, ADMIN_RESOURCES.users, owner, { name: 'New name' }, 'update')).not.toThrow();
    });
    it('rejects invalid account email edits instead of bypassing model validation', () => {
        expect(() => authorizeAdminMutation(actor, ADMIN_RESOURCES.users, { ...owner, _id: 'other' }, { email: 'not-an-email' }, 'update')).toThrow(/valid account email/);
    });
});
