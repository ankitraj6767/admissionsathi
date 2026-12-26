import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ read: vi.fn(), list: vi.fn(), update: vi.fn(), bulk: vi.fn() }));
vi.mock('@/db/repositories/admin.repository', async (load) => ({
    ...(await load<Record<string, unknown>>()), findAdminDocById: m.read, findAdminMutationDocs: m.list,
    setAdminDocValues: m.update, bulkSetAdminDocValues: m.bulk,
}));
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { updateResourceDoc, deleteResourceDoc, restoreResourceDoc, bulkUpdateStatus } from '@/services/admin/crud.service';
import { resolvePermissions } from '@/lib/auth/rbac';

const id = '507f1f77bcf86cd799439011', owner = '507f1f77bcf86cd799439012';
const actor = { id, name: 'Staff', email: 'staff@example.invalid', roles: ['super_admin'], permissions: resolvePermissions(['super_admin']) };
const ordinary = { _id: id, name: 'Enquiry', user: owner, source: 'loan_enquiry', status: 'new', updatedAt: new Date('2026-12-25') };
const withdrawn = { ...ordinary, status: 'closed', ownerWithdrawnAt: new Date('2026-12-26') };
beforeEach(() => {
    vi.resetAllMocks(); m.read.mockResolvedValue(withdrawn); m.list.mockResolvedValue([withdrawn]); m.update.mockResolvedValue(true); m.bulk.mockResolvedValue(1);
});
describe('generic staff operations cannot bypass an owner withdrawal', () => {
    it('blocks reopening, deleting, restoring and bulk stages for a withdrawn row even with super-admin access', async () => {
        const r = ADMIN_RESOURCES.leads;
        await expect(updateResourceDoc(r, id, { status: 'contacted' }, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        await expect(deleteResourceDoc(r, id, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        await expect(restoreResourceDoc(r, id, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        await expect(bulkUpdateStatus(r, [id], 'follow_up', actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(m.update).not.toHaveBeenCalled();
        expect(m.bulk).not.toHaveBeenCalled();
    });
    it('retains normal lead workflow but guards the exact absent marker in single/bulk writes', async () => {
        m.read.mockResolvedValue(ordinary);
        m.list.mockResolvedValue([ordinary]);
        await expect(updateResourceDoc(ADMIN_RESOURCES.leads, id, { status: 'contacted' }, actor)).resolves.toMatchObject({ id });
        expect(m.update).toHaveBeenCalledWith(expect.anything(), id, expect.objectContaining({ status: 'contacted' }), expect.objectContaining({ guard: expect.objectContaining({ ownerWithdrawnAt: { $exists: false }, status: 'new', source: 'loan_enquiry', user: owner }) }));
        m.update.mockResolvedValueOnce(false);
        await expect(updateResourceDoc(ADMIN_RESOURCES.leads, id, { status: 'contacted' }, actor)).rejects.toMatchObject({ code: 'STALE' });
        expect(await bulkUpdateStatus(ADMIN_RESOURCES.leads, [id], 'contacted', actor)).toBe(1);
        expect(m.list).toHaveBeenCalledWith(expect.anything(), [id], expect.arrayContaining(['ownerWithdrawnAt']));
        expect(m.bulk).toHaveBeenCalledWith(expect.anything(), [id], expect.objectContaining({ status: 'contacted' }), expect.objectContaining({ $or: [expect.objectContaining({ ownerWithdrawnAt: { $exists: false } })] }));
    });
});
