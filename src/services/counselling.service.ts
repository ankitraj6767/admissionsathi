import 'server-only';
import {
    addCounsellorRating,
    createBooking,
    cancelQueuedBookingAppointmentNotices,
    findBookingByIdempotencyKey,
    findBookingByReference,
    findBookingOwner,
    generateBookingReference,
    getBookingById,
    getCounsellorBySlug,
    listBookingsForUser,
    pickCounsellorForAssignment,
    setBookingFeedback,
    updateUpcomingBooking,
} from '@/db/repositories/counsellor.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { ConflictError, NotFoundError } from '@/lib/action-helpers';
import { addLeadActivity, normalizePhone } from '@/db/repositories/lead.repository';
import { createLeadFromForm } from '@/services/lead.service';
import { queueNotification } from '@/services/notification.service';
import { recordAudit } from '@/services/audit.service';
import { logger } from '@/lib/logger';
import { BOOKING_STATUSES, type BookingStatus } from '@/config/constants';
import { safeRecordedMeetingLink } from '@/lib/counselling/meeting-link';
import type { CounsellingBookingDoc } from '@/db/models/counselling.model';
import type { BookingFormInput } from '@/schemas/counselling.schema';

export interface CreateBookingResult {
    reference: string;
    scheduledAt: Date;
    status: BookingStatus;
    counsellorName?: string;
    meetingLink?: string;
}

/**
 * Creates a counselling booking together with its CRM lead.
 * Idempotent on `idempotencyKey`, so a double submit returns the first booking.
 */
export async function createBookingFromForm(
    input: BookingFormInput & { userId?: string },
): Promise<CreateBookingResult> {
    const existing = await findBookingByIdempotencyKey(input.idempotencyKey);
    if (existing) return replayBooking(existing, input);

    const scheduledAt = new Date(input.scheduledAt);
    if (!Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
        throw new ConflictError('Choose a preferred time in the future.');
    }

    const candidate = input.counsellorSlug
        ? await getCounsellorBySlug(input.counsellorSlug)
        : await pickCounsellorForAssignment({ stateId: input.stateId || undefined });
    // This is an assignment preference, not proof of availability or a reservation.
    const counsellor = candidate?.isAcceptingLeads === true && !candidate.isDeleted ? candidate : null;

    const { lead } = await createLeadFromForm({
        name: input.name,
        phone: input.phone,
        email: input.email || '',
        courseInterest: input.courseInterest || '',
        preferredTime: '',
        stateId: input.stateId || '',
        cityId: input.cityId || '',
        message: input.message || '',
        consent: input.consent,
        source: 'counselling_page',
        sourceDetail: input.type,
        collegeSlug: input.collegeSlug || undefined,
        examSlug: input.examSlug || undefined,
        idempotencyKey: `${input.idempotencyKey}-lead`,
        userId: input.userId,
    }, { notifyStudent: false });

    const reference = await generateBookingReference();
    let booking: CounsellingBookingDoc;
    try {
        booking = await createBooking({
            reference,
            lead: lead._id,
            user: input.userId as never,
            counsellor: counsellor?._id,
            counsellorName: counsellor?.name,
            type: input.type,
            mode: input.mode,
            isPaid: false,
            paymentStatus: 'not_required',
            studentName: input.name,
            phone: input.phone,
            email: input.email || undefined,
            courseInterest: input.courseInterest || undefined,
            scheduledAt,
            durationMinutes: counsellor?.freeSessionMinutes ?? 30,
            status: 'requested',
            source: 'website',
            idempotencyKey: input.idempotencyKey,
        });
    } catch (error) {
        // Concurrent identical requests can hit the unique idempotency key.
        // Only recover a matching owner/contact record, and never repeat side effects.
        if ((error as { code?: number }).code !== 11000) throw error;
        const winner = await findBookingByIdempotencyKey(input.idempotencyKey);
        if (!winner) throw error;
        return replayBooking(winner, input);
    }

    const whenLabel = scheduledAt.toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
    });

    await addLeadActivity({
        lead: lead._id,
        type: 'booking',
        title: `Counselling requested for ${whenLabel} IST`,
        detail: counsellor ? `Preferred counsellor: ${counsellor.name} (pending confirmation)` : 'Awaiting counsellor assignment and confirmation',
        isInternal: false,
    });

    const bookingVariables = {
        name: input.name,
        reference,
        scheduledAt: whenLabel,
        counsellorName: counsellor?.name ?? 'To be assigned',
        mode: input.mode,
    };

    const acknowledgement = `Hi ${input.name}, we received your counselling request for ${whenLabel} IST (reference ${reference}). This is your preferred time, not a confirmed appointment. Our team must confirm availability before the session.`;

    if (input.email) {
        await queueNotification({
            event: 'booking.requested',
            channel: 'email',
            to: input.email,
            title: 'Your counselling request was received',
            body: acknowledgement,
            actionUrl: '/dashboard/bookings',
            variables: bookingVariables,
            dedupeKey: `booking-request-email-${booking._id}`,
        });
    }

    await queueNotification({
        event: 'booking.requested',
        channel: 'whatsapp',
        to: input.phone,
        title: 'Counselling request received',
        body: acknowledgement,
        variables: bookingVariables,
        dedupeKey: `booking-request-wa-${booking._id}`,
    });

    await recordAudit({
        action: 'booking.create',
        entity: 'CounsellingBooking',
        entityId: String(booking._id),
        entityLabel: `${reference} — ${input.name}`,
        newValues: { status: 'requested', type: input.type, counsellor: counsellor?.name, scheduledAt: scheduledAt.toISOString() },
    });

    logger.info('booking.created', { reference, counsellor: counsellor?.slug, type: input.type });

    return replayBooking(booking, input);
}

function replayBooking(
    booking: CounsellingBookingDoc,
    input: BookingFormInput & { userId?: string },
): CreateBookingResult {
    if ((booking.user ? String(booking.user) : undefined) !== input.userId
        || normalizePhone(booking.phone) !== normalizePhone(input.phone)
        || (booking.email ?? '').toLowerCase() !== (input.email ?? '').toLowerCase()) {
        throw new ConflictError('Unable to reuse this booking request. Please start a new booking.');
    }
    if (!booking.scheduledAt || !Number.isFinite(booking.scheduledAt.getTime())) {
        throw new ConflictError('This booking has no recorded time. Please check its details with support.');
    }
    if (!BOOKING_STATUSES.includes(booking.status as BookingStatus)) {
        throw new ConflictError('This booking has an unrecognised status. Please check its details with support.');
    }
    return {
        reference: booking.reference,
        scheduledAt: booking.scheduledAt,
        status: booking.status as BookingStatus,
        counsellorName: booking.counsellorName,
        meetingLink: safeRecordedMeetingLink(booking.status, booking.meetingLink),
    };
}

export async function rescheduleBooking(
    bookingId: string,
    scheduledAt: Date,
    reason: string | undefined,
    ownerId?: string,
): Promise<'requested'> {
    const booking = await getBookingById(bookingId);
    if (!booking || (ownerId && String(booking.user) !== ownerId)) throw new NotFoundError('Booking not found.');
    if (!Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
        throw new ConflictError('Choose a preferred time in the future.');
    }

    // All public action time changes return to requested. Actual reservation
    // and confirmation are separate admin workflows with availability checks.
    const updated = await updateUpcomingBooking(bookingId, booking.scheduledAt, ownerId, {
        rescheduledFrom: booking.scheduledAt,
        scheduledAt,
        rescheduleCount: (booking.rescheduleCount ?? 0) + 1,
        status: 'requested',
        meetingLink: '',
        ...(reason
            ? { internalNotes: `${booking.internalNotes ?? ''}\nReschedule requested: ${reason}`.trim() }
            : {}),
    }, booking.status, booking.reservationRevision);
    if (!updated) throw new ConflictError('This session is no longer upcoming or was already changed. Refresh to continue.');

    await cancelQueuedBookingAppointmentNotices(String(booking._id), booking.reservationRevision).catch(() => undefined);

    const whenLabel = scheduledAt.toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: 'Asia/Kolkata',
    });
    const variables = {
        name: booking.studentName,
        reference: booking.reference,
        scheduledAt: whenLabel,
        counsellorName: booking.counsellorName ?? 'To be assigned',
        mode: booking.mode,
    };
    const body = `Your preferred counselling time is now ${whenLabel} IST (reference ${booking.reference}). Your request still awaits confirmation. The previous appointment and any previous meeting link no longer apply.`;
    await queueNotification({
        event: 'booking.requested',
        channel: 'whatsapp',
        to: booking.phone,
        title: 'Counselling request updated',
        body,
        variables,
    });
    if (booking.email) await queueNotification({
        event: 'booking.requested',
        channel: 'email',
        to: booking.email,
        title: 'Counselling request updated',
        body,
        actionUrl: '/dashboard/bookings',
        variables,
    });
    return 'requested';
}

export async function cancelBooking(bookingId: string, reason: string, ownerId?: string): Promise<void> {
    const booking = await getBookingById(bookingId);
    if (!booking || (ownerId && String(booking.user) !== ownerId)) throw new NotFoundError('Booking not found.');

    const updated = await updateUpcomingBooking(bookingId, booking.scheduledAt, ownerId, { status: 'cancelled', cancellationReason: reason }, booking.status, booking.reservationRevision);
    if (!updated) throw new ConflictError('This session is no longer upcoming or was already changed. Refresh to continue.');

    await cancelQueuedBookingAppointmentNotices(String(booking._id), booking.reservationRevision).catch(() => undefined);

    // The student must be told, whoever cancelled. A silently cancelled session is
    // someone turning up to an empty meeting link.
    await queueNotification({
        event: 'booking.cancelled',
        channel: 'whatsapp',
        to: booking.phone,
        title: 'Session cancelled',
        body: `Your Admission Sathi counselling session (${booking.reference}) has been cancelled. Reply to rebook, or book a new slot on the site.`,
        variables: {
            name: booking.studentName,
            reference: booking.reference,
            reason,
        },
        dedupeKey: `booking-cancel-wa-${booking._id}`,
    });

    if (booking.email) {
        await queueNotification({
            event: 'booking.cancelled',
            channel: 'email',
            to: booking.email,
            title: 'Your counselling session has been cancelled',
            body: `Hi ${booking.studentName}, your counselling session (${booking.reference}) has been cancelled. You can book a new slot any time.`,
            actionUrl: '/book-counselling',
            variables: {
                name: booking.studentName,
                reference: booking.reference,
                reason,
            },
            dedupeKey: `booking-cancel-email-${booking._id}`,
        });
    }
}

/**
 * Owner of a booking, for the authorization check in the Server Actions.
 * Returns `null` when the booking does not exist.
 */
export async function getBookingOwner(
    bookingId: string,
): Promise<{ id: string; userId?: string } | null> {
    return findBookingOwner(bookingId);
}

/**
 * Stores session feedback and folds the rating into the counsellor's average.
 * Returns `false` when the booking no longer exists.
 */
export async function submitBookingFeedback(input: {
    bookingId: string;
    ownerId: string;
    rating: number;
    comment?: string;
}): Promise<boolean> {
    const booking = await setBookingFeedback(input.bookingId, input.ownerId, {
        rating: input.rating,
        comment: input.comment,
        submittedAt: new Date(),
    });

    if (!booking) return false;

    if (booking.counsellor) {
        await addCounsellorRating(String(booking.counsellor), input.rating);
    }

    return true;
}

export async function getBookingsForUser(userId: string) {
    const rows = await listBookingsForUser(userId, 50);
    return toPlain(rows);
}

export async function getBookingByReference(reference: string) {
    const booking = await findBookingByReference(reference.toUpperCase());
    return booking ? toPlain(booking) : null;
}
