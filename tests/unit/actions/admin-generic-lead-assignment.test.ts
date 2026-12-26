import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ require: vi.fn(), read: vi.fn(), denorm: vi.fn(), write: vi.fn(), create: vi.fn(), audit: vi.fn(), assignable:vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermission: mocks.require }));
vi.mock('@/db/repositories/admin.repository', async (load) => ({
    ...(await load<Record<string, unknown>>()), findAdminDocById: mocks.read, findAdminFieldValue: mocks.denorm, setAdminDocValues: mocks.write, createAdminDoc: mocks.create,
}));
vi.mock('@/db/repositories/counsellor.repository',async load=>({...await load<Record<string,unknown>>(),getAssignableCounsellorById:mocks.assignable}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), updateTag: vi.fn(), unstable_cache: <T>(fn: T) => fn }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('@/lib/counselling/appointment-dispatch-after', () => ({ scheduleAppointmentConfirmationDispatch: vi.fn() }));
import { createResourceAction, updateResourceAction } from '@/actions/admin/crud.actions';
import { AuthorizationError } from '@/lib/auth/rbac';
const id = '507f1f77bcf86cd799439011', old = '507f1f77bcf86cd799439012', next = '507f1f77bcf86cd799439013';
const actor = { id, roles: ['support_agent'], name: 'Staff', email: 'staff@example.invalid', permissions: ['lead.read', 'lead.update', 'lead.create', 'counselling.read'] };
const form = { name: 'Lead', phone: '9876500000', source: 'admin_manual', status: 'new', priority: 'medium' };
beforeEach(() => {
    mocks.require.mockResolvedValue(actor);
    mocks.read.mockResolvedValue({ ...form, _id: id, assignedTo: old, assignedToName: 'Old counsellor' });
    mocks.assignable.mockResolvedValue({_id:next,name:'New counsellor'});
    mocks.denorm.mockResolvedValue('New counsellor'); mocks.write.mockResolvedValue(true); mocks.create.mockResolvedValue({ _id: id, name: 'Lead' });
});
describe('direct generic lead server action assignment guard', () => {
    it('denies assignment/update/clear without lead.assign before mutation or audit', async () => {
        expect(await updateResourceAction('leads', id, { ...form, assignedTo: next })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await updateResourceAction('leads', id, { ...form, assignedTo: '' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await createResourceAction('leads', { ...form, assignedTo: next })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(mocks.assignable).not.toHaveBeenCalled(); expect(mocks.write).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.denorm).not.toHaveBeenCalled(); expect(mocks.audit).not.toHaveBeenCalled();
        expect(mocks.require).toHaveBeenCalledWith('lead.update');
        expect(mocks.require).toHaveBeenCalledWith('lead.create');
    });
    it('ordinary update omits or preserves exact old relationship and authorized real assignment succeeds', async () => {
        expect(await updateResourceAction('leads', id, { ...form, name: 'Edit' })).toMatchObject({ ok: true });
        expect(await updateResourceAction('leads', id, { ...form, assignedTo: old })).toMatchObject({ ok: true });
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('assignedTo');
        expect(mocks.write.mock.calls[1][2]).not.toHaveProperty('assignedTo');
        expect(mocks.denorm).not.toHaveBeenCalled();
        expect(mocks.assignable).not.toHaveBeenCalled();
        mocks.require.mockResolvedValue({ ...actor, permissions: [...actor.permissions, 'lead.assign'] });
        expect(await updateResourceAction('leads', id, { ...form, assignedTo: next })).toMatchObject({ ok: true });
        expect(mocks.assignable).toHaveBeenCalledExactlyOnceWith(next);
        expect(mocks.write.mock.calls[2][2]).toMatchObject({ assignedTo: next, assignedToName: 'New counsellor' });
    });
    it('rejects a demo or otherwise unavailable target even with lead.assign before mutation, denormalization or audit', async()=>{
        mocks.require.mockResolvedValue({...actor,permissions:[...actor.permissions,'lead.assign']});
        mocks.assignable.mockResolvedValue(null); // exact active/non-demo lookup has no eligible row
        expect(await updateResourceAction('leads',id,{...form,assignedTo:next})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await createResourceAction('leads',{...form,assignedTo:next})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(mocks.assignable).toHaveBeenCalledTimes(2);
        expect(mocks.denorm).not.toHaveBeenCalled();expect(mocks.write).not.toHaveBeenCalled();expect(mocks.create).not.toHaveBeenCalled();expect(mocks.audit).not.toHaveBeenCalled();
    });
    it('preserves action-level lead.update permission before any lookup', async () => {
        mocks.require.mockRejectedValueOnce(new AuthorizationError());
        expect(await updateResourceAction('leads', id, { ...form, assignedTo: next })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.write).not.toHaveBeenCalled();
    });
});
