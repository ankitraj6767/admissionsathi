import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ read: vi.fn(), denorm: vi.fn(), write: vi.fn(), create: vi.fn(), assignable:vi.fn() }));
vi.mock('@/db/repositories/admin.repository', async (load) => ({
    ...(await load<Record<string, unknown>>()), findAdminDocById: mocks.read, findAdminFieldValue: mocks.denorm, setAdminDocValues: mocks.write, createAdminDoc: mocks.create,
}));
vi.mock('@/db/repositories/counsellor.repository', async load=>({...await load<Record<string,unknown>>(),getAssignableCounsellorById:mocks.assignable}));
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { createResourceDoc, updateResourceDoc } from '@/services/admin/crud.service';
const id = '507f1f77bcf86cd799439011', old = '507f1f77bcf86cd799439012', next = '507f1f77bcf86cd799439013';
const actor = { id, roles: ['support_agent'], name: 'Staff', email: 'staff@example.invalid', permissions: ['lead.read', 'lead.update', 'lead.create', 'counselling.read'] };
beforeEach(() => {
    mocks.read.mockResolvedValue({ _id: id, name: 'Lead', status: 'new', assignedTo: old, assignedToName: 'Original counsellor' });
    mocks.write.mockResolvedValue(true); mocks.create.mockResolvedValue({ _id: id, name: 'Lead' }); mocks.denorm.mockResolvedValue('New counsellor'); mocks.assignable.mockResolvedValue({_id:next,name:'New counsellor'});
});
describe('generic Lead service rejects assignment permission bypass', () => {
    it('rejects an eligible actor choosing a suppressed demo/inactive target before creating or changing a lead',async()=>{
        const assigner={...actor,permissions:[...actor.permissions,'lead.assign']};
        mocks.assignable.mockResolvedValue(null);
        await expect(updateResourceDoc(ADMIN_RESOURCES.leads,id,{assignedTo:next},assigner)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(createResourceDoc(ADMIN_RESOURCES.leads,{assignedTo:next},assigner)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.denorm).not.toHaveBeenCalled();
        expect(mocks.write).not.toHaveBeenCalled();expect(mocks.create).not.toHaveBeenCalled();
    });

    it('denies replacement, clearing and new assignment without stronger permission before lookup/write', async () => {
        await expect(updateResourceDoc(ADMIN_RESOURCES.leads, id, { assignedTo: next }, actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(updateResourceDoc(ADMIN_RESOURCES.leads, id, { assignedTo: undefined }, actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(createResourceDoc(ADMIN_RESOURCES.leads, { assignedTo: next }, actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        expect(mocks.assignable).not.toHaveBeenCalled(); expect(mocks.denorm).not.toHaveBeenCalled(); expect(mocks.write).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled();
    });
    it('preserves unchanged/omitted assignment on ordinary lead update without denormalizing it', async () => {
        await updateResourceDoc(ADMIN_RESOURCES.leads, id, { name: 'Updated' }, actor);
        await updateResourceDoc(ADMIN_RESOURCES.leads, id, { name: 'Changed', assignedTo: old }, actor);
        for (const call of mocks.write.mock.calls) {
            expect(call[2]).not.toHaveProperty('assignedTo');
            expect(call[2]).not.toHaveProperty('assignedToName');
        }
        expect(mocks.denorm).not.toHaveBeenCalled();
        expect(mocks.assignable).not.toHaveBeenCalled();
    });
    it('allows authorized replace and clear, while also requiring existing lead.update permission', async () => {
        const assigner = { ...actor, permissions: [...actor.permissions, 'lead.assign'] };
        await updateResourceDoc(ADMIN_RESOURCES.leads, id, { assignedTo: next }, assigner);
        expect(mocks.assignable).toHaveBeenCalledExactlyOnceWith(next);
        expect(mocks.denorm).toHaveBeenCalledExactlyOnceWith('Counsellor', next, 'name');
        expect(mocks.write.mock.calls[0][2]).toMatchObject({ assignedTo: next, assignedToName: 'New counsellor' });
        await updateResourceDoc(ADMIN_RESOURCES.leads, id, { assignedTo: undefined }, assigner);
        expect(mocks.write.mock.calls[1][2]).toMatchObject({ assignedTo: undefined, assignedToName: undefined });
        await expect(updateResourceDoc(ADMIN_RESOURCES.leads, id, { assignedTo: next }, { ...assigner, permissions: ['lead.assign', 'counselling.read'] })).rejects.toMatchObject({ code: 'FORBIDDEN' });
        expect(mocks.write).toHaveBeenCalledTimes(2);
    });
});
