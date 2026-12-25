import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ connect: vi.fn(), lead: vi.fn(), booking: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mocks.connect }));
vi.mock('@/db/models/lead.model', () => ({ Lead: { aggregate: mocks.lead } }));
vi.mock('@/db/models/counselling.model', () => ({ CounsellingBooking: { aggregate: mocks.booking } }));
import { followUpPipeline, getFollowUpQueue } from '@/services/admin/follow-up-queue.service';

const now = new Date('2026-12-25T18:20:00Z');
const leadActor = { roles: ['lead_manager'], permissions: ['lead.read'] };
const id = '507f1f77bcf86cd799439011';
describe('bounded queue queries', () => {
    it('queries actual recorded dates with disjoint overdue and today windows, omitting terminal/archived leads', () => {
        const overdue = followUpPipeline({ family: 'leads', filter: 'overdue' }, now);
        expect(overdue[0]).toMatchObject({ $match: { isDeleted: { $ne: true }, followUpAt: { $lt: now } } });
        const status = (overdue[0] as { $match: { status: { $in: string[] } } }).$match.status.$in;
        expect(status).toContain('session_completed');
        expect(status).not.toContain('converted');
        expect(status).not.toContain('closed');
        expect(status).not.toContain('lost');
        expect(followUpPipeline({ family: 'leads', filter: 'today' }, now)[0]).toMatchObject({ $match: { followUpAt: { $gte: now, $lt: new Date('2026-12-25T18:30:00Z') } } });
        expect(overdue[2]).toEqual({ $limit: 51 });
    });
    it('separates requested bookings from recorded reservation times and terminal session follow-up', () => {
        expect(followUpPipeline({ family: 'bookings', filter: 'requested' }, now)[0]).toMatchObject({ $match: { status: 'requested' } });
        expect(followUpPipeline({ family: 'bookings', filter: 'appointment-past' }, now)[0]).toMatchObject({ $match: { status: { $in: ['confirmed', 'rescheduled'] }, scheduledAt: { $lt: now } } });
        expect(followUpPipeline({ family: 'bookings', filter: 'overdue' }, now)[0]).toMatchObject({ $match: { status: { $in: ['requested', 'confirmed', 'rescheduled', 'completed'] } } });
        expect(followUpPipeline({ family: 'bookings', filter: 'unassigned' }, now)[0]).toMatchObject({ $match: { status: { $in: ['requested', 'confirmed', 'rescheduled'] }, $expr: { $ne: [{ $type: '$counsellor' }, 'objectId'] } } });
    });
    it('projects flags and dates, not raw contact fields', () => {
        const lead = followUpPipeline({ family: 'leads', filter: 'overdue' }, now);
        const booking = followUpPipeline({ family: 'bookings', filter: 'requested' }, now);
        for (const pipeline of [lead, booking]) {
            const projection = JSON.stringify(pipeline);
            expect(projection).not.toMatch(/phone|email|studentName|meetingLink|internalNotes|userAgent|ipHash|assignedToName|counsellorName/);
        }
        expect(JSON.stringify(lead)).toContain('$consent.given');
    });
    it('refuses unauthorized families and malformed filters before database access', async () => {
        await expect(getFollowUpQueue(leadActor, { family: 'bookings', filter: 'overdue' }, now)).rejects.toThrow();
        await expect(getFollowUpQueue(leadActor, { family: 'leads', filter: 'requested' }, now)).rejects.toThrow();
        expect(mocks.connect).not.toHaveBeenCalled();
    });
    it('returns at most 50 usable rows and explicitly distinguishes outage', async () => {
        mocks.connect.mockResolvedValue(undefined);
        const option = vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(Array.from({ length: 51 }, () => ({ _id: id, status: 'new' }))) });
        mocks.lead.mockReturnValue({ option });
        const result = await getFollowUpQueue(leadActor, { family: 'leads', filter: 'overdue' }, now);
        expect(result?.rows).toHaveLength(50);
        expect(result?.truncated).toBe(true);
        expect(option).toHaveBeenCalledWith({ maxTimeMS: 4000 });
        mocks.connect.mockRejectedValueOnce(new Error('fixture outage'));
        expect(await getFollowUpQueue(leadActor, { family: 'leads', filter: 'overdue' }, now)).toBeNull();
        expect(mocks.booking).not.toHaveBeenCalled();
    });
});
