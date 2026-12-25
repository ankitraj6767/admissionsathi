import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { bulkUpdateStatus, deleteResourceDoc, updateResourceDoc } from '@/services/admin/crud.service';
import { resolvePermissions } from '@/lib/auth/rbac';

const actorId = '6a647bb04a9a6303e5d22078';
const targetId = '6a647bb04a9a6303e5d22079';
const actor = { id: actorId, name: 'Owner A', email: 'a@example.invalid', roles: ['super_admin'], permissions: resolvePermissions(['super_admin']) };
const owner = { _id: targetId, name: 'Owner B', email: 'b@example.invalid', roles: ['super_admin'], deniedPermissions: [], extraPermissions: [], status: 'active', isDeleted: false, adminAccessRevision: 3, updatedAt: new Date('2026-12-25') };
const mock = vi.hoisted(() => ({ read: vi.fn(), batch: vi.fn(), update: vi.fn(), bulk: vi.fn(), fence: vi.fn() }));
vi.mock('@/db/repositories/admin.repository', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    findAdminDocById: mock.read, findAdminMutationDocs: mock.batch,
    setAdminDocValues: mock.update, bulkSetAdminDocValues: mock.bulk,
}));
vi.mock('@/db/repositories/live-access.repository', () => ({ readLiveRolePermissions: vi.fn(async () => []) }));
vi.mock('@/db/repositories/owner-safety.repository', () => ({ withRetainedRecoveryOwner: mock.fence }));
const session = { fakeSession: true };
beforeEach(() => {
    mock.read.mockResolvedValue(owner);
    mock.batch.mockResolvedValue([owner]);
    mock.update.mockResolvedValue(true);
    mock.bulk.mockResolvedValue(1);
    mock.fence.mockImplementation(async (_actor: string, _targets: string[], fn: (session: unknown) => Promise<unknown>) => fn(session));
});
describe('CRUD owner fence integration', () => {
    it('uses the same session and exact guarded target for owner demotion/suspension', async () => {
        await updateResourceDoc(ADMIN_RESOURCES.users, targetId, { status: 'suspended' }, actor);
        expect(mock.fence).toHaveBeenCalledWith(actorId, [targetId], expect.any(Function));
        expect(mock.update).toHaveBeenCalledWith(expect.anything(), targetId, expect.objectContaining({ status: 'suspended' }), expect.objectContaining({
            session, guard: expect.objectContaining({ roles: ['super_admin'], status: 'active', adminAccessRevision: 3 }),
        }));
    });
    it('fences owner deletion and bulk suspension, requiring complete snapshot match', async () => {
        await deleteResourceDoc(ADMIN_RESOURCES.users, targetId, actor);
        expect(mock.update).toHaveBeenCalledWith(expect.anything(), targetId, expect.objectContaining({ isDeleted: true, status: 'suspended' }), expect.objectContaining({ session }));
        await bulkUpdateStatus(ADMIN_RESOURCES.users, [targetId], 'suspended', actor);
        expect(mock.bulk).toHaveBeenCalledWith(expect.anything(), [targetId], expect.objectContaining({ status: 'suspended' }), expect.objectContaining({ $or: [expect.objectContaining({ adminAccessRevision: 3 })] }), { session, requireAll: true });
    });
    it('preserves ordinary account profile updates without transaction overhead', async () => {
        await updateResourceDoc(ADMIN_RESOURCES.users, targetId, { name: 'Updated name' }, actor);
        expect(mock.fence).not.toHaveBeenCalled();
        expect(mock.update).toHaveBeenCalledWith(expect.anything(), targetId, expect.objectContaining({ name: 'Updated name' }), expect.not.objectContaining({ session }));
    });
    it('fails inside transaction on a stale owner target instead of reporting success', async () => {
        mock.update.mockResolvedValueOnce(false);
        await expect(updateResourceDoc(ADMIN_RESOURCES.users, targetId, { status: 'suspended' }, actor)).rejects.toMatchObject({ code: 'STALE' });
        expect(mock.fence).toHaveBeenCalledOnce();
    });
});
