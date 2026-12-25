import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCurrentActor, requireAnyPermission, requirePermission } from '@/lib/auth/session';
import { resolveLiveAccess } from '@/lib/auth/live-permissions';
import { authorizeAdminMutation } from '@/lib/auth/admin-mutation';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { PERMISSIONS } from '@/config/permissions';
import { resolvePermissions } from '@/lib/auth/rbac';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), user: vi.fn(), roles: vi.fn() }));
vi.mock('@/lib/auth/index', () => ({ auth: mocks.auth }));
vi.mock('@/db/repositories/live-access.repository', () => ({
    readLiveAccessUser: mocks.user,
    readLiveRolePermissions: mocks.roles,
}));
const id = '6a647bb04a9a6303e5d22078';
const otherId = '6a647bb04a9a6303e5d22079';
const active = { _id: id, name: 'Current Name', email: 'current@example.invalid', status: 'active', roles: ['content_editor'], extraPermissions: [], deniedPermissions: [] };
const storedRole = { key: 'content_editor', permissions: ['article.read'] };

beforeEach(() => {
    mocks.auth.mockResolvedValue({ user: { id, name: 'Stale Name', email: 'stale@example.invalid', roles: ['super_admin'], permissions: [...PERMISSIONS] } });
    mocks.user.mockResolvedValue(active);
    mocks.roles.mockResolvedValue([storedRole]);
});

describe('live server authorization', () => {
    it('does not trust stale token grants and uses only current identity/profile', async () => {
        expect(await getCurrentActor()).toMatchObject({ id, name: active.name, email: active.email, roles: ['content_editor'], permissions: ['article.read'] });
        await expect(requirePermission('article.publish')).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(requireAnyPermission(['users.manage', 'article.publish'])).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
    it('applies role updates and account-level denials on the next call even with unchanged JWT', async () => {
        await expect(requirePermission('article.read')).resolves.toMatchObject({ id });
        mocks.roles.mockResolvedValue([{ key: 'content_editor', permissions: ['article.publish', 'article.read'] }]);
        mocks.user.mockResolvedValue({ ...active, deniedPermissions: ['article.read'] });
        await expect(requirePermission('article.read')).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(requirePermission('article.publish')).resolves.toMatchObject({ id });
    });
    it.each([null, { ...active, status: 'suspended' }, { ...active, status: 'pending' }, { ...active, isDeleted: true }, { ...active, selfClosedAt: new Date() }, { ...active, email: `deleted-${id}@deleted.invalid` }, { ...active, _id: otherId }])('rejects revoked/missing/mismatched identity %#', async (row) => {
        mocks.user.mockResolvedValue(row);
        await expect(requirePermission('article.read')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' });
        expect(mocks.roles).not.toHaveBeenCalled();
    });
    it('fails closed if the database or role query fails', async () => {
        mocks.user.mockRejectedValueOnce(new Error('unavailable'));
        expect(await getCurrentActor()).toBeNull();
        mocks.roles.mockRejectedValueOnce(new Error('unavailable'));
        expect(await getCurrentActor()).toBeNull();
    });
    it('avoids database reads for anonymous and malformed identities', async () => {
        mocks.auth.mockResolvedValueOnce(null).mockResolvedValueOnce({ user: { id: 'not-an-id' } });
        expect(await getCurrentActor()).toBeNull();
        expect(await getCurrentActor()).toBeNull();
        expect(mocks.user).not.toHaveBeenCalled();
    });
    it('preserves a normal student session but denies admin permission despite stale token', async () => {
        mocks.user.mockResolvedValue({ ...active, roles: ['student'] });
        mocks.roles.mockResolvedValue([]);
        expect(await getCurrentActor()).toMatchObject({ id, roles: ['student'], permissions: [] });
        await expect(requirePermission('article.read')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
    it('denies stale and legacy JWTs after password recovery even when role grants remain valid', async () => {
        mocks.user.mockResolvedValue({ ...active, credentialVersion: 1 });
        expect(await getCurrentActor()).toBeNull();
        mocks.auth.mockResolvedValue({ user: { id, credentialVersion: 0 } });
        expect(await getCurrentActor()).toBeNull();
        mocks.auth.mockResolvedValue({ user: { id, credentialVersion: 1 } });
        expect(await getCurrentActor()).toMatchObject({ id, permissions: ['article.read'] });
    });
    it('does not share identity or permission results across calls', async () => {
        expect(await getCurrentActor()).toMatchObject({ id });
        mocks.auth.mockResolvedValue({ user: { id: otherId } });
        mocks.user.mockResolvedValue({ ...active, _id: otherId, roles: ['student'] });
        mocks.roles.mockResolvedValue([]);
        expect(await getCurrentActor()).toMatchObject({ id: otherId, permissions: [] });
        expect(mocks.user).toHaveBeenLastCalledWith(otherId);
    });
});

describe('stored role rules', () => {
    it('does not restore defaults on missing role records and never implies staff from unknown or student roles', () => {
        expect(resolveLiveAccess(['content_editor', 'unknown'], ['article.publish'], [], [])).toEqual({ roles: ['student'], permissions: [] });
        expect(resolveLiveAccess(['student'], ['users.manage'], [], [{ key: 'student', permissions: ['users.manage'] }])).toEqual({ roles: ['student'], permissions: [] });
    });
    it('merges present valid role records and explicit grants, then applies denials', () => {
        expect(resolveLiveAccess(['content_editor', 'analyst'], ['article.publish', 'invalid'], ['article.read'], [
            storedRole, { key: 'analyst', permissions: ['analytics.view', 'invalid'] },
        ])).toEqual({ roles: ['content_editor', 'analyst'], permissions: ['analytics.view', 'article.publish'] });
    });
    it('keeps super-admin recovery access independent of missing stored role definitions', () => {
        expect(resolveLiveAccess(['super_admin'], [], [], []).permissions).toEqual([...PERMISSIONS]);
    });
    it('protects dynamically privileged targets from ordinary user managers', () => {
        const actor = { id, name: 'Admin', email: 'admin@example.invalid', roles: ['admin'], permissions: resolvePermissions(['admin']) };
        const target = { _id: otherId, roles: ['content_editor'], extraPermissions: [], deniedPermissions: [] };
        const liveResolver = (roles: string[], extras: string[] = [], denied: string[] = []) =>
            resolveLiveAccess(roles, extras, denied, [{ key: 'content_editor', permissions: ['roles.manage'] }]).permissions;
        expect(() => authorizeAdminMutation(actor, ADMIN_RESOURCES.users, target, {}, 'delete', liveResolver)).toThrow();
    });
});
