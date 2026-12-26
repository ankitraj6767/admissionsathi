import 'server-only';
import { EXCLUDE_DEMO_COUNSELLORS } from '@/config/demo-counsellors';
import { randomBytes } from 'node:crypto';
import { Types, type ClientSession, type Connection, type FilterQuery } from 'mongoose';
import { connectToDatabase, mongoose } from '@/db/connect';
import '@/db/models/counselling.model';
import type { CounsellingBookingDoc, CounsellorDoc } from '@/db/models/counselling.model';
import { Notification } from '@/db/models/system.model';
import { appointmentQueuedNoticeFilter } from '@/lib/counselling/appointment-notice';
import { ConflictError, StaleDataError } from '@/lib/action-helpers';
import { MAX_BOOKING_DURATION, RESERVING_BOOKING_STATUSES, validateCounsellorWindow, type BookingReservation } from '@/lib/admin/booking-confirmation';
import { istDayWindow } from '@/lib/admin/booking-time';

/** Admin manual bookings need a real unique reference even when entered offline. */
export function newAdminBookingReference(now = new Date()): string {
    const date = now.toISOString().slice(2, 7).replace('-', '');
    return 'BK' + date + randomBytes(8).toString('hex').toUpperCase();
}

/** Half-open [start,end) interval overlap, accounting for each recorded duration. */
export function overlappingBookingFilter(reservation: BookingReservation, targetId?: string): FilterQuery<CounsellingBookingDoc> {
    const earliest = new Date(reservation.start.getTime() - MAX_BOOKING_DURATION * 60_000);
    // The lower bound accelerates normal 5–240 minute slots; unusually long
    // legacy numeric durations remain eligible. Missing/invalid durations
    // conservatively occupy the maximum supported duration, not zero.
    const duration = {
        $cond: [
            { $and: [{ $isNumber: '$durationMinutes' }, { $gt: ['$durationMinutes', 0] }] },
            '$durationMinutes',
            MAX_BOOKING_DURATION,
        ],
    };
    return {
        counsellor: new Types.ObjectId(reservation.counsellorId),
        ...(targetId ? { _id: { $ne: new Types.ObjectId(targetId) } } : {}),
        status: { $in: [...RESERVING_BOOKING_STATUSES] },
        scheduledAt: { $lt: reservation.end },
        $or: [{ scheduledAt: { $gte: earliest } }, { durationMinutes: { $gt: MAX_BOOKING_DURATION } }],
        $expr: { $gt: [{ $add: ['$scheduledAt', { $multiply: [duration, 60_000] }] }, reservation.start] },
    };
}

type FencedCounsellor = Pick<CounsellorDoc, 'name' | 'availability' | 'sessionModes' | 'maxDailyBookings'>;

/**
 * Write the counsellor row before reading intersecting bookings and writing the
 * target in the same transaction. Concurrent confirmations for that counsellor
 * conflict at the row fence; retry reads the newly committed reservation.
 */
export async function withConfirmedBookingReservation<T>(
    reservation: BookingReservation,
    targetId: string | undefined,
    operation: (session: ClientSession, counsellorName: string) => Promise<T>,
): Promise<T> {
    await connectToDatabase();
    return reserveConfirmedBookingOnConnection(mongoose.connection, reservation, targetId, operation);
}

/** Explicit connection makes replica-set concurrency verifiable without any production database. */
export async function reserveConfirmedBookingOnConnection<T>(
    connection: Connection,
    reservation: BookingReservation,
    targetId: string | undefined,
    operation: (session: ClientSession, counsellorName: string) => Promise<T>,
): Promise<T> {
    const Counsellor = connection.model<CounsellorDoc>('Counsellor');
    const CounsellingBooking = connection.model<CounsellingBookingDoc>('CounsellingBooking');
    const session = await connection.startSession();
    try {
        const result = await session.withTransaction(async () => {
            const counsellor = await Counsellor.findOneAndUpdate(
                { _id: reservation.counsellorId, status: 'active', isDeleted: { $ne: true }, ...EXCLUDE_DEMO_COUNSELLORS },
                { $inc: { bookingAccessRevision: 1 } },
                { session, new: true, timestamps: false },
            ).select('name availability sessionModes maxDailyBookings').lean<FencedCounsellor>().exec();
            if (!counsellor) throw new ConflictError('The selected counsellor is not available for a new reservation. Choose an available active counsellor.');
            validateCounsellorWindow(reservation, counsellor);
            const conflict = await CounsellingBooking.findOne(overlappingBookingFilter(reservation, targetId))
                .select('_id').session(session).maxTimeMS(4_000).lean().exec();
            if (conflict) throw new ConflictError('This counsellor already has a confirmed or rescheduled session overlapping that time. Choose another slot.');

            const maxDaily = counsellor.maxDailyBookings;
            if (Number.isInteger(maxDaily) && maxDaily > 0) {
                const day = istDayWindow(reservation.start);
                const count = await CounsellingBooking.countDocuments({
                    counsellor: reservation.counsellorId,
                    ...(targetId ? { _id: { $ne: targetId } } : {}),
                    status: { $in: [...RESERVING_BOOKING_STATUSES, 'completed', 'no_show'] },
                    scheduledAt: { $gte: day.start, $lt: day.end },
                }).session(session).maxTimeMS(4_000).exec();
                if (count >= maxDaily) throw new ConflictError('The counsellor has reached the configured daily booking limit. Choose another day or counsellor.');
            }

            // A long wait or transaction retry must not confirm a slot now in the past.
            validateCounsellorWindow(reservation, counsellor);
            return operation(session, counsellor.name);
        });
        if (result === undefined) throw new StaleDataError('Booking confirmation did not complete. Refresh and try again.');
        return result;
    } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 20) {
            throw new ConflictError('Booking confirmation requires a transaction-capable MongoDB deployment. The booking was not confirmed.');
        }
        throw error;
    } finally {
        await session.endSession();
    }
}

/** Cancel precisely the old reservation's queued notices; sent/processing are historical. */
export async function cancelLegacyAdminBookingNotices(bookingId: string, session?: ClientSession, revision?: string): Promise<void> {
    await connectToDatabase();
    await Notification.updateMany(appointmentQueuedNoticeFilter(bookingId, revision),
        { $set: { state: 'cancelled', lastError: 'Previous appointment changed or cancelled' } }, { session }).exec();
}
