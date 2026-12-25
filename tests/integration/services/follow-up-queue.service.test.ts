import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { Lead } from '@/db/models/lead.model';
import { CounsellingBooking } from '@/db/models/counselling.model';
import { getFollowUpQueue } from '@/services/admin/follow-up-queue.service';
const now = new Date('2026-12-25T18:00:00Z');
const actor = { roles: ['lead_manager'], permissions: ['lead.read', 'counselling.read'] };

describe('CRM follow-up query Mongo semantics', () => {
    it('selects persisted overdue / later-today / undated / unassigned open leads without contact data', async () => {
        const overdue = new Types.ObjectId(), today = new Types.ObjectId(), closed = new Types.ObjectId(), undated = new Types.ObjectId(), archived = new Types.ObjectId();
        const date = new Date(now.getTime() - 60_000);
        const common = { createdAt: date, phone: 'fixture-private-phone', name: 'fixture-private-name', email: 'fixture-private-email' };
        await Lead.collection.insertMany([
            { ...common, _id: overdue, reference: 'AS261200001', status: 'new', followUpAt: date, consent: { given: true } },
            { ...common, _id: today, reference: 'AS261200002', status: 'qualified', followUpAt: now, assignedTo: new Types.ObjectId() },
            { ...common, _id: closed, reference: 'AS261200003', status: 'closed', followUpAt: date },
            { ...common, _id: undated, reference: 'AS261200004', status: 'follow_up' },
            { ...common, _id: archived, reference: 'AS261200005', status: 'new', isDeleted: true, followUpAt: date },
        ]);
        const report = await getFollowUpQueue(actor, { family: 'leads', filter: 'overdue' }, now);
        expect(report?.rows.map(row => row.id)).toEqual([overdue.toHexString()]);
        expect(JSON.stringify(report)).not.toContain('fixture-private');
        expect((await getFollowUpQueue(actor, { family: 'leads', filter: 'today' }, now))?.rows.map(row => row.id)).toEqual([today.toHexString()]);
        expect((await getFollowUpQueue(actor, { family: 'leads', filter: 'undated' }, now))?.rows.map(row => row.id)).toEqual([undated.toHexString()]);
    });
    it('does not label a past requested time as confirmed; includes only explicit completed-session follow-up in due view', async () => {
        const requested = new Types.ObjectId(), completed = new Types.ObjectId(), confirmed = new Types.ObjectId(), cancelled = new Types.ObjectId();
        const date = new Date(now.getTime() - 60_000);
        const common = { createdAt: date, scheduledAt: date, meetingLink: 'fixture-private-link' };
        await CounsellingBooking.collection.insertMany([
            { ...common, _id: requested, reference: 'BK261200001', status: 'requested' },
            { ...common, _id: completed, reference: 'BK261200002', status: 'completed', followUpAt: date },
            { ...common, _id: confirmed, reference: 'BK261200003', status: 'confirmed' },
            { ...common, _id: cancelled, reference: 'BK261200004', status: 'cancelled', followUpAt: date },
        ]);
        const past = await getFollowUpQueue(actor, { family: 'bookings', filter: 'appointment-past' }, now);
        expect(past?.rows.map(row => row.id)).toEqual([confirmed.toHexString()]);
        expect(JSON.stringify(past)).not.toContain('fixture-private');
        expect((await getFollowUpQueue(actor, { family: 'bookings', filter: 'overdue' }, now))?.rows.map(row => row.id)).toEqual([completed.toHexString()]);
        expect((await getFollowUpQueue(actor, { family: 'bookings', filter: 'requested' }, now))?.rows.map(row => row.id)).toEqual([requested.toHexString()]);
    });
});
