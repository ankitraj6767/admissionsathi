import { Types, mongo } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.12', 'user-agent': 'vitest' }) }));
import { Counsellor } from '@/db/models/counselling.model';
import { Lead, LeadActivity } from '@/db/models/lead.model';
import { listCounsellors, listLeadCounsellorOptions } from '@/db/repositories/counsellor.repository';
import { createLeadManually, getLeadCreateCounsellorOptions } from '@/services/admin/lead-admin.service';
import { DEMO_COUNSELLOR_FINGERPRINTS } from '@/config/demo-counsellors';
import type { SessionActor } from '@/lib/auth/rbac';
const actor: SessionActor = {
    id: String(new Types.ObjectId()), roles: ['lead_manager'], permissions: ['lead.create'],
    name: 'Staff', email: 'staff@example.invalid',
};
const input = { name: 'Synthetic student', phone: '9876500000', source: 'admin_manual' as const, priority: 'medium' as const };
function row(index: number, overrides: Record<string, unknown> = {}) {
    return { _id: new Types.ObjectId(), name: 'Counsellor ' + index, slug: 'fixture-' + index, email: 'fixture-' + index + '@example.invalid',
        phone: '1234567890', user: new Types.ObjectId(), bio: 'x'.repeat(4000), meetingLinkTemplate: 'https://example.invalid/private',
        availability: [{ weekday: 1, startTime: '09:00', endTime: '17:00', isActive: true }],
        displayOrder: index, rating: { average: 4, count: 1 }, status: 'active', isDeleted: false,
        activeLeadCount: index, isAcceptingLeads: index % 2 === 0, ...overrides };
}
describe('lead picker projected exact parity and manual create authorization', () => {
    it('retains old exact active non-demo order and 60-row limit, without private fields', async () => {
        const { 'rating.average': average, 'rating.count': count, ...demo } = DEMO_COUNSELLOR_FINGERPRINTS[0]!;
        await Counsellor.collection.insertMany([
            ...Array.from({ length: 65 }, (_, i) => row(i + 1)),
            row(66, { status: 'inactive', displayOrder: -2 }),
            row(67, { isDeleted: true, displayOrder: -1 }),
            row(68, { ...demo, rating: { average, count }, displayOrder: -3 }),
        ]);
        const old = await listCounsellors({ limit: 60 });
        const projected = await listLeadCounsellorOptions();
        expect(projected).toEqual(old.map(({ _id, name, activeLeadCount, isAcceptingLeads }) => ({ _id, name, activeLeadCount, isAcceptingLeads })));
        expect(projected).toHaveLength(60);
        expect(projected[0]?.name).toBe('Counsellor 1');
        expect(projected[59]?.name).toBe('Counsellor 60');
        expect(await getLeadCreateCounsellorOptions(actor)).toEqual([]);
        const options = await getLeadCreateCounsellorOptions({ ...actor, permissions: ['lead.create', 'lead.assign'] });
        expect(options).toEqual(projected.map(({ _id, name, activeLeadCount }) => ({ id: String(_id), name, activeLeadCount })));
        const bytes = (rows: object[]) => rows.reduce((sum, item) => sum + mongo.BSON.calculateObjectSize(item), 0);
        console.log(JSON.stringify({ fixture: '60 eligible synthetic counsellors', fullBsonBytes: bytes(old), projectedBsonBytes: bytes(projected) }));
        expect(bytes(projected)).toBeLessThan(bytes(old) / 10);
    });
    it('does not permit malicious assignment without permission and still creates unassigned lead with omitted or empty input', async () => {
        const target = row(1, { isAcceptingLeads: true });
        await Counsellor.collection.insertOne(target);
        await expect(createLeadManually({ ...input, assignedTo: String(target._id) }, actor)).rejects.toThrow('permission');
        expect(await Lead.countDocuments()).toBe(0);
        expect(await LeadActivity.countDocuments()).toBe(0);
        expect((await Counsellor.findById(target._id).lean())?.activeLeadCount).toBe(1);
        const created = await createLeadManually({ ...input, assignedTo: '' }, actor);
        const lead = await Lead.findById(created.leadId).lean();
        expect(lead?.assignedTo).toBeUndefined();
        expect(await LeadActivity.countDocuments({ lead: lead?._id, type: 'created' })).toBe(1);
    });
});
