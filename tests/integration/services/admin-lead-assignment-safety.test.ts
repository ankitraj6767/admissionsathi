import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { Lead } from '@/db/models/lead.model';
import { Counsellor } from '@/db/models/counselling.model';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { updateResourceDoc } from '@/services/admin/crud.service';
const actor = { id: new Types.ObjectId().toHexString(), roles: ['support_agent'], name: 'Staff', email: 'staff@example.invalid', permissions: ['lead.read', 'lead.update', 'counselling.read'] };
describe('generic lead assignment Mongo boundary', () => {
    it('keeps prior assignment for unauthorized denied actor and permits authorized reassignment', async () => {
        const old = new Types.ObjectId(), next = new Types.ObjectId(), id = new Types.ObjectId();
        await Counsellor.collection.insertMany([{ _id: old, name: 'Old counsellor', slug: 'old', status: 'active' }, { _id: next, name: 'New counsellor', slug: 'new', status: 'active' }]);
        await Lead.collection.insertOne({ _id: id, reference: 'AS261200001', name: 'Fixture', phone: '9876500000', phoneNormalized: '9876500000', source: 'admin_manual', status: 'new', assignedTo: old, assignedToName: 'Old counsellor' });
        const resource = ADMIN_RESOURCES.leads;
        await updateResourceDoc(resource, String(id), { name: 'Changed' }, actor);
        await updateResourceDoc(resource, String(id), { assignedTo: String(old) }, actor);
        await expect(updateResourceDoc(resource, String(id), { assignedTo: String(next) }, actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(updateResourceDoc(resource, String(id), { assignedTo: undefined }, actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        expect(String((await Lead.findById(id).lean())?.assignedTo)).toBe(String(old));
        await updateResourceDoc(resource, String(id), { assignedTo: String(next) }, { ...actor, permissions: [...actor.permissions, 'lead.assign'] });
        expect(String((await Lead.findById(id).lean())?.assignedTo)).toBe(String(next));
        expect((await Lead.findById(id).lean())?.assignedToName).toBe('New counsellor');
    });
});
