import 'server-only';
import { Types, type ClientSession, type Connection } from 'mongoose';
import { connectToDatabase, mongoose } from '@/db/connect';
import { CounsellingBooking, type CounsellingBookingDoc } from '@/db/models/counselling.model';
import '@/db/models/lead.model';
import type { LeadDoc } from '@/db/models/lead.model';
import '@/db/models/system.model';
import type { NotificationDoc } from '@/db/models/system.model';
import {
    appointmentBinding, appointmentConfirmationClaimTarget, appointmentConfirmationTicket, appointmentNoticeBookingId, buildAppointmentNoticeRows, currentAppointmentDecision,
    type AppointmentBooking, type AppointmentConfirmationChannel, type AppointmentDispatchTicket, type AppointmentLead, type AppointmentOutboxReceipt, type CurrentAppointmentDecision,
} from '@/lib/counselling/appointment-notice';

const bookingProjection = '_id user lead reference studentName phone email status scheduledAt counsellor durationMinutes mode meetingLink timezone reservationRevision source idempotencyKey';
const leadProjection = '_id user source idempotencyKey phone email consent.given consent.givenAt consent.textVersion isDeleted';

async function readAppointment(connection: Connection, bookingId: string, session?: ClientSession) {
    const bookingQuery = connection.model<CounsellingBookingDoc>('CounsellingBooking').findById(bookingId).select(bookingProjection).maxTimeMS(4000);
    if (session) bookingQuery.session(session);
    const booking = await bookingQuery.lean<AppointmentBooking>().exec();
    if (!booking?.lead) return { booking, lead: null };
    const leadQuery = connection.model<LeadDoc>('Lead').findById(booking.lead).select(leadProjection).maxTimeMS(4000);
    if (session) leadQuery.session(session);
    const lead = await leadQuery.lean<AppointmentLead>().exec();
    return { booking, lead };
}

/** Invoked only from the existing counsellor reservation transaction, after the booking write. */
export async function enqueueReservedAppointmentNotices(bookingId: string, session: ClientSession): Promise<AppointmentOutboxReceipt> {
    await connectToDatabase();
    return enqueueReservedAppointmentNoticesWithReceiptOnConnection(mongoose.connection, bookingId, session);
}

/** Explicit connection allows disposable replica-set transaction regression. */
export async function enqueueReservedAppointmentNoticesOnConnection(connection: Connection, bookingId: string, session: ClientSession): Promise<number> {
    return (await enqueueReservedAppointmentNoticesWithReceiptOnConnection(connection, bookingId, session)).queued;
}

/** Ticket comes from the exact persisted binding and successful insertion, never caller input. */
export async function enqueueReservedAppointmentNoticesWithReceiptOnConnection(connection: Connection, bookingId: string, session: ClientSession): Promise<AppointmentOutboxReceipt> {
    if (!session.inTransaction()) throw new Error('Appointment outbox requires the reservation transaction');
    const { booking, lead } = await readAppointment(connection, bookingId, session);
    const binding = booking ? appointmentBinding(booking) : null;
    const now = new Date();
    if (!booking || !binding || new Date(binding.scheduledAt) <= now) throw new Error('Reserved appointment unavailable or elapsed inside transaction');
    const rows = buildAppointmentNoticeRows(booking, lead, now);
    if (!rows.length) return { queued: 0 };
    // Deterministic _id and dedupeKey. Never swallow insertion failures: a
    // transaction must not commit a consented reservation without its intents.
    await connection.model<NotificationDoc>('Notification').insertMany(rows.map(row => ({ ...row, _id: new Types.ObjectId(row._id) })), { session, ordered: true });
    return { queued: rows.length, confirmation: appointmentConfirmationTicket(binding) };
}

/**
 * Claim exactly one post-commit confirmation channel using the same
 * queued->processing atomic state fence as daily cron. Never claim reminders.
 * Remaining unclaimed rows are still available to daily cron.
 */
export async function claimAppointmentConfirmationNotice(ticket: AppointmentDispatchTicket, channel: AppointmentConfirmationChannel, maxAttempts = 4): Promise<NotificationDoc | null> {
    const target = appointmentConfirmationClaimTarget(ticket, channel);
    if (!target) return null;
    await connectToDatabase();
    return claimAppointmentConfirmationNoticeOnConnection(mongoose.connection, ticket, channel, maxAttempts);
}

export async function claimAppointmentConfirmationNoticeOnConnection(connection: Connection, ticket: AppointmentDispatchTicket, channel: AppointmentConfirmationChannel, maxAttempts = 4): Promise<NotificationDoc | null> {
    const target = appointmentConfirmationClaimTarget(ticket, channel);
    if (!target || !Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 4) return null;
    return connection.model<NotificationDoc>('Notification').findOneAndUpdate(
        { ...target, _id: new Types.ObjectId(target._id), state: 'queued', scheduledFor: { $lte: new Date() }, attempts: { $lt: maxAttempts } },
        { $set: { state: 'processing' }, $inc: { attempts: 1 } },
        { new: true },
    ).maxTimeMS(4000).lean<NotificationDoc>().exec();
}

/** Last-read delivery guard. Missing binding is an unsafe legacy confirmation, not a valid notice. */
export async function resolveCurrentAppointmentNotice(notification: NotificationDoc): Promise<CurrentAppointmentDecision> {
    const bookingId = appointmentNoticeBookingId(notification);
    if (!bookingId) return currentAppointmentDecision(notification, null, null);
    await connectToDatabase();
    const { lead } = await readAppointment(mongoose.connection, bookingId);
    // Re-read the reservation after resolving linked consent, so the last DB
    // observation before dispatch is the current slot, not a stale first read.
    const booking = await CounsellingBooking.findById(bookingId).select(bookingProjection).maxTimeMS(4000).lean<AppointmentBooking>().exec();
    return currentAppointmentDecision(notification, booking, lead);
}
