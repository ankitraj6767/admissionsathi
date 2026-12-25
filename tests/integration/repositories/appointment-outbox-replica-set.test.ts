import mongoose, { type Connection, type Model } from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Counsellor, CounsellingBooking, type CounsellorDoc, type CounsellingBookingDoc } from '@/db/models/counselling.model';
import { Lead, type LeadDoc } from '@/db/models/lead.model';
import { Notification, type NotificationDoc } from '@/db/models/system.model';
import { reserveConfirmedBookingOnConnection } from '@/db/repositories/booking-reservation.repository';
import { enqueueReservedAppointmentNoticesWithReceiptOnConnection, claimAppointmentConfirmationNoticeOnConnection } from '@/db/repositories/appointment-notice.repository';
import { appointmentQueuedNoticeFilter } from '@/lib/counselling/appointment-notice';
import { istDayWindow } from '@/lib/admin/booking-time';

// Disposable replica set only. Never use production connection or provider APIs.
// RUN_BOOKING_REPLSET=1 npm run test:integration -- tests/integration/repositories/appointment-outbox-replica-set.test.ts
describe.runIf(process.env.RUN_BOOKING_REPLSET === '1')('transactional appointment outbox', () => {
    let repl: MongoMemoryReplSet;
    let connection: Connection;
    let counsellors: Model<CounsellorDoc>, bookings: Model<CounsellingBookingDoc>, leads: Model<LeadDoc>, notifications: Model<NotificationDoc>;
    beforeAll(async () => {
        repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
        connection = await mongoose.createConnection(repl.getUri(), { dbName: 'appointment-outbox-test' }).asPromise();
        counsellors = connection.model('Counsellor', Counsellor.schema);
        bookings = connection.model('CounsellingBooking', CounsellingBooking.schema);
        leads = connection.model('Lead', Lead.schema);
        notifications = connection.model('Notification', Notification.schema);
        await Promise.all([counsellors.init(), bookings.init(), leads.init(), notifications.init()]);
    }, 120_000);
    afterAll(async () => { await connection?.close(); await repl?.stop(); }, 60_000);

    it('rolls back reservation and queue together; successful commit and changed revision preserve only current queued notices', async () => {
        const day = istDayWindow(new Date(Date.now() + 3 * 86_400_000));
        const start = new Date(day.start.getTime() + 10 * 3600_000);
        const counsellor = await counsellors.create({
            name: 'Test counsellor', slug: 'outbox-test-counsellor', email: 'counsellor@example.invalid',
            status: 'active', sessionModes: ['Phone Call'], maxDailyBookings: 8,
            availability: [{ weekday: day.weekday, startTime: '10:00', endTime: '12:00', isActive: true }],
        });
        const lead = await leads.create({
            reference: 'AS-OUTBOX', name: 'Test student', phone: '9876500000', phoneNormalized: '9876500000', email: 'student@example.invalid',
            source: 'counselling_page', idempotencyKey: 'outbox-req-lead',
            consent: { given: true, givenAt: new Date(), textVersion: 'v1' },
        });
        const booking = await bookings.create({
            reference: 'BK-OUTBOX', lead: lead._id, source: 'website', idempotencyKey: 'outbox-req', studentName: 'Test student',
            phone: lead.phone, email: lead.email, mode: 'Phone Call', status: 'requested',
            scheduledAt: start, durationMinutes: 30,
        });
        const reserve = (revision: string, fail = false, previous?: string) => reserveConfirmedBookingOnConnection(connection, {
            counsellorId: String(counsellor._id), start, end: new Date(start.getTime() + 30 * 60_000), durationMinutes: 30, mode: 'Phone Call',
        }, String(booking._id), async session => {
            await bookings.updateOne({ _id: booking._id }, { $set: { counsellor: counsellor._id, status: previous ? 'rescheduled' : 'confirmed', reservationRevision: revision } }, { session });
            if (previous) await notifications.updateMany(appointmentQueuedNoticeFilter(String(booking._id), previous), { $set: { state: 'cancelled' } }, { session });
            const queued = await enqueueReservedAppointmentNoticesWithReceiptOnConnection(connection, String(booking._id), session);
            if (fail) throw new Error('Forced transaction rollback');
            return queued;
        });
        await expect(reserve('a'.repeat(32), true)).rejects.toThrow('Forced transaction rollback');
        expect((await bookings.findById(booking._id))?.status).toBe('requested');
        expect(await notifications.countDocuments({})).toBe(0);
        const first = await reserve('a'.repeat(32));
        expect(first.queued).toBe(2);
        expect(first.confirmation).toBeDefined();
        expect((await bookings.findById(booking._id))?.reservationRevision).toBe('a'.repeat(32));
        expect(await notifications.countDocuments({ state: 'queued' })).toBe(2);
        const second = await reserve('b'.repeat(32), false, 'a'.repeat(32));
        expect(second.queued).toBe(2);
        expect(second.confirmation).toBeDefined();
        expect(await notifications.countDocuments({ state: 'cancelled' })).toBe(2);
        const current = await notifications.find({ state: 'queued' }).lean();
        expect(current.map(row => row.event).sort()).toEqual(['booking.reminder', 'booking.rescheduled']);
        expect(current.every(row => row.dedupeKey?.includes('b'.repeat(32)))).toBe(true);
        // A targeted callback races with another worker but can never claim a
        // cancelled old revision, reminder, or already-processing confirmation.
        await expect(claimAppointmentConfirmationNoticeOnConnection(connection, first.confirmation!, 'email')).resolves.toBeNull();
        const claims = await Promise.all([
            claimAppointmentConfirmationNoticeOnConnection(connection, second.confirmation!, 'email'),
            claimAppointmentConfirmationNoticeOnConnection(connection, second.confirmation!, 'email'),
        ]);
        expect(claims.filter(Boolean)).toHaveLength(1);
        expect(claims.find(Boolean)).toMatchObject({ event: 'booking.rescheduled', channel: 'email', state: 'processing' });
        expect(await notifications.countDocuments({ state: 'queued', event: 'booking.reminder' })).toBe(1);
        expect(await notifications.countDocuments({ state: 'cancelled' })).toBe(2);

    });
});
