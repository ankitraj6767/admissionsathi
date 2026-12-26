import 'server-only';
import {
    addCounsellorRating,
    createBooking,
    cancelQueuedBookingAppointmentNotices,
    findBookingByIdempotencyKey,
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
import { scopedIntakeRetryKey, isLegacyIntakeRetryKey } from '@/lib/public-intake-guard';
import { INTAKE_REFERENCE_ATTEMPTS, isIntakeDuplicateKey } from '@/lib/intake-reference';
import { BOOKING_STATUSES, type BookingStatus } from '@/config/constants';
import { getAvailableSlots } from '@/services/counselling-public.service';
import { parseExplicitBookingTime } from '@/lib/counselling/student-booking-time';
import { bookingActionRevision, bookingAllowsOwnerActionRevision } from '@/lib/counselling/booking-action-revision';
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
    const key = scopedIntakeRetryKey('booking', input.idempotencyKey);
    const lookup = (candidate: string) => findBookingByIdempotencyKey(candidate).catch(() => {
        throw new Error('Booking receipt could not be confirmed. Retry the same details.');
    });
    const readReplay = async () => await lookup(key)
        ?? (isLegacyIntakeRetryKey(input.idempotencyKey) ? await lookup(input.idempotencyKey) : null);
    const existing = await readReplay();
    if (existing) return replayBooking(existing, input);

    const scheduledAt = parseExplicitBookingTime(input.scheduledAt);
    if (!Number.isFinite(scheduledAt.getTime()) || scheduledAt.getTime() <= Date.now()) {
        throw new ConflictError('Choose a preferred time in the future.');
    }

    const candidate = input.counsellorSlug
        ? await getCounsellorBySlug(input.counsellorSlug)
        : await pickCounsellorForAssignment({ stateId: input.stateId && /^[a-f0-9]{24}$/i.test(input.stateId) ? input.stateId : undefined });
    // This is an assignment preference, not proof of availability or a reservation.
    const counsellor = candidate?.status === 'active' && candidate.isAcceptingLeads === true && !candidate.isDeleted ? candidate : null;
    if (input.counsellorSlug) {
        if (!counsellor) throw new ConflictError('This preferred counsellor is no longer available. Refresh the list or choose a general request.');
        if (Array.isArray(counsellor.sessionModes) && counsellor.sessionModes.length && !counsellor.sessionModes.includes(input.mode)) {
            throw new ConflictError('That counsellor does not offer the selected session mode.');
        }
        // Recheck the current configured preference list before any CRM write.
        // This is not an atomic reservation; confirmation remains staff-only.
        const current = await getAvailableSlots(counsellor);
        if (!current.some(slot => slot.iso === scheduledAt.toISOString())) {
            throw new ConflictError('This preferred time is no longer listed. Refresh the counsellor calendar or choose a general request.');
        }
    }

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
        idempotencyKey: input.idempotencyKey,
        userId: input.userId,
    }, { notifyStudent: false, scope: 'booking', legacyKey: `${input.idempotencyKey}-lead` });

    let booking: CounsellingBookingDoc | undefined;
    for (let attempt = 0; attempt < INTAKE_REFERENCE_ATTEMPTS; attempt++) {
        try {
            booking = await createBooking({
                reference: await generateBookingReference(),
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
                idempotencyKey: key,
            });
            break;
        } catch (error) {
            if (!isIntakeDuplicateKey(error)) throw new Error('Booking receipt could not be confirmed. Retry the same details.');
            const winner = await readReplay();
            if (winner) return replayBooking(winner, input);
            // Unlike an idempotency collision, a reference collision has no
            // matching row. Retry insert with a fresh reference, same key.
        }
    }
    if (!booking) throw new ConflictError('Booking receipt could not be confirmed. Retry the same details.');
    const reference = booking.reference;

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
    }).catch(() => logger.warn('booking.timeline_failed'));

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
            actionUrl: input.userId ? '/dashboard/bookings' : '/contact',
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
        entityLabel: reference,
        newValues: { status: 'requested', type: input.type, counsellor: counsellor?.name, scheduledAt: scheduledAt.toISOString() },
    });

    logger.info('booking.created', { type: input.type });

    return replayBooking(booking, input);
}

function replayBooking(
    booking: CounsellingBookingDoc,
    input: BookingFormInput & { userId?: string },
): CreateBookingResult {
    if ((booking.user ? String(booking.user) : undefined) !== input.userId
        || normalizePhone(booking.phone) !== normalizePhone(input.phone)
        || (booking.email ?? '').trim().toLowerCase() !== (input.email ?? '').trim().toLowerCase()) {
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
        // A guest's reference or retry key is not mailbox proof. Meeting
        // credentials remain on the owner dashboard or confirmed contact channel.
        meetingLink: input.userId ? safeRecordedMeetingLink(booking.status, booking.meetingLink) : undefined,
    };
}

function requireCurrentBookingSnapshot(booking: CounsellingBookingDoc, ownerId?: string, expectedRevision?: string) {
    if (ownerId && (!bookingAllowsOwnerActionRevision(booking) || !expectedRevision || bookingActionRevision(booking) !== expectedRevision)) {
        throw new ConflictError('This booking can no longer be changed or was updated. Refresh booking details to continue.');
    }
}

export async function rescheduleBooking(
    bookingId: string,
    scheduledAt: Date,
    reason: string | undefined,
    ownerId?: string,
    expectedRevision?: string,
): Promise<'requested'> {
    const booking = await getBookingById(bookingId);
    if (!booking || (ownerId && String(booking.user) !== ownerId)) throw new NotFoundError('Booking not found.');
    requireCurrentBookingSnapshot(booking, ownerId, expectedRevision);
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
    }, booking.status, booking.reservationRevision, ownerId ? { updatedAt: booking.updatedAt } : undefined);
    if (!updated) throw new ConflictError('This booking can no longer be changed or was updated. Refresh booking details to continue.');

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
    const body = `Your preferred counselling time is now ${whenLabel} IST (reference ${booking.reference}). Your request still awaits confirmation. ${booking.status === 'requested' ? 'The previous preferred time no longer applies.' : 'The previous appointment and any previous meeting link no longer apply.'}`;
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

export async function cancelBooking(bookingId: string, reason: string, ownerId?: string, expectedRevision?: string): Promise<void> {
    const booking = await getBookingById(bookingId);
    if (!booking || (ownerId && String(booking.user) !== ownerId)) throw new NotFoundError('Booking not found.');
    requireCurrentBookingSnapshot(booking, ownerId, expectedRevision);

    const updated = await updateUpcomingBooking(bookingId, booking.scheduledAt, ownerId, { status: 'cancelled', cancellationReason: reason }, booking.status, booking.reservationRevision, ownerId ? { updatedAt: booking.updatedAt } : undefined);
    if (!updated) throw new ConflictError('This booking can no longer be changed or was updated. Refresh booking details to continue.');

    await cancelQueuedBookingAppointmentNotices(String(booking._id), booking.reservationRevision).catch(() => undefined);

    // The student must be told, whoever cancelled. A silently cancelled session is
    // someone turning up to an empty meeting link.
    await queueNotification({
        event: 'booking.cancelled',
        channel: 'whatsapp',
        to: booking.phone,
        title: 'Counselling booking cancelled',
        body: `Your Admission Sathi counselling booking (${booking.reference}) has been cancelled. Reply to rebook, or book a new slot on the site.`,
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
            title: 'Your counselling booking has been cancelled',
            body: `Hi ${booking.studentName}, your counselling booking (${booking.reference}) has been cancelled. You can book a new slot any time.`,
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
    return toPlain(rows.map(row => ({
        _id: row._id, reference: row.reference, type: row.type, mode: row.mode, counsellorName: row.counsellorName,
        scheduledAt: row.scheduledAt, durationMinutes: row.durationMinutes, preferredTimeLabel: row.preferredTimeLabel,
        status: row.status, meetingLink: safeRecordedMeetingLink(row.status, row.meetingLink), studentSummary: row.studentSummary,
        feedback: row.feedback?.rating === undefined ? undefined : { rating: row.feedback.rating },
        actionRevision: bookingAllowsOwnerActionRevision(row) ? bookingActionRevision(row) : undefined,
    })));
}
