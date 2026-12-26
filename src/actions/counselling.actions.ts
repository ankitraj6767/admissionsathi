'use server';

import { revalidatePath } from 'next/cache';
import {
    bookingFeedbackSchema,
    bookingFormSchema,
    cancelBookingSchema,
    rescheduleBookingSchema,
} from '@/schemas/counselling.schema';
import {
    cancelBooking,
    createBookingFromForm,
    getBookingOwner,
    rescheduleBooking,
    submitBookingFeedback,
} from '@/services/counselling.service';
import { getCurrentActor, requireActor } from '@/lib/auth/session';
import { parseExplicitBookingTime } from '@/lib/counselling/student-booking-time';
import { guardPublicIntake } from '@/lib/public-intake-guard';
import { NotFoundError, fail, runAction, succeed } from '@/lib/action-helpers';
import { can, isStaff } from '@/lib/auth/rbac';
import type { ActionResult } from '@/types/common';
import type { BookingStatus } from '@/config/constants';

export interface BookingSuccess {
    reference: string;
    scheduledAt: string;
    status: BookingStatus;
    counsellorName?: string;
    meetingLink?: string;
}

export async function createBookingAction(input: unknown): Promise<ActionResult<BookingSuccess>> {
    return runAction({ action: 'booking.create' }, async () => {
        const data = bookingFormSchema.parse(input);
        if (data.website) {
            return succeed({ reference: 'IGNORED', scheduledAt: new Date().toISOString(), status: 'requested' });
        }

        const actor = await getCurrentActor();
        const limited = await guardPublicIntake('booking', data.phone, actor?.id);
        if (!limited.success) {
            return fail('Too many booking attempts. Please try again later.', 'RATE_LIMITED');
        }

        const scheduled = parseExplicitBookingTime(data.scheduledAt);
        if (!Number.isFinite(scheduled.getTime())) {
            return fail('Choose a slot in the future.', 'VALIDATION', { scheduledAt: ['Pick a valid slot'] });
        }

        const result = await createBookingFromForm({ ...data, userId: actor?.id });

        revalidatePath('/dashboard/bookings');

        const statusMessages: Record<BookingStatus, string> = {
            requested: 'Request received. Your preferred time is not yet confirmed.',
            confirmed: 'Your existing session is confirmed.',
            rescheduled: 'Your existing session was rescheduled.',
            completed: 'Your existing session is completed.',
            cancelled: 'Your existing request was cancelled.',
            no_show: 'Your existing session is recorded as a no-show.',
        };
        return succeed(
            {
                reference: result.reference,
                scheduledAt: result.scheduledAt.toISOString(),
                status: result.status,
                counsellorName: result.counsellorName,
                meetingLink: actor ? result.meetingLink : undefined,
            },
            statusMessages[result.status],
        );
    });
}

export async function rescheduleBookingAction(input: unknown): Promise<ActionResult<{ id: string }>> {
    return runAction({ action: 'booking.reschedule' }, async () => {
        const data = rescheduleBookingSchema.parse(input);
        const actor = await requireActor();

        const booking = await getBookingOwner(data.bookingId);
        if (!booking) throw new NotFoundError('Booking not found.');

        const staff = isStaff(actor) && can(actor, 'counselling.manage');
        if (booking.userId !== actor.id && !staff) throw new NotFoundError('Booking not found.');
        const ownerId = staff ? undefined : actor.id;

        const scheduled = parseExplicitBookingTime(data.scheduledAt);
        if (!Number.isFinite(scheduled.getTime()) || scheduled.getTime() <= Date.now()) {
            return fail('Choose a slot in the future.', 'VALIDATION', { scheduledAt: ['Pick a valid slot'] });
        }
        if (ownerId && !data.expectedRevision) return fail('Refresh booking details before changing this request.', 'CONFLICT');
        await rescheduleBooking(data.bookingId, scheduled, data.reason, ownerId, data.expectedRevision);
        revalidatePath('/dashboard/bookings');
        revalidatePath('/admin/counselling');
        return succeed({ id: data.bookingId }, 'Preferred time updated. Request still awaits confirmation.');
    });
}

export async function cancelBookingAction(input: unknown): Promise<ActionResult<{ id: string }>> {
    return runAction({ action: 'booking.cancel' }, async () => {
        const data = cancelBookingSchema.parse(input);
        const actor = await requireActor();

        const booking = await getBookingOwner(data.bookingId);
        if (!booking) throw new NotFoundError('Booking not found.');

        const staff = isStaff(actor) && can(actor, 'counselling.manage');
        if (booking.userId !== actor.id && !staff) throw new NotFoundError('Booking not found.');
        const ownerId = staff ? undefined : actor.id;

        if (ownerId && !data.expectedRevision) return fail('Refresh booking details before cancelling this request.', 'CONFLICT');
        await cancelBooking(data.bookingId, data.reason, ownerId, data.expectedRevision);
        revalidatePath('/dashboard/bookings');
        revalidatePath('/admin/counselling');
        return succeed({ id: data.bookingId }, 'Booking cancelled.');
    });
}

export async function submitBookingFeedbackAction(
    input: unknown,
): Promise<ActionResult<{ id: string }>> {
    return runAction({ action: 'booking.feedback' }, async () => {
        const data = bookingFeedbackSchema.parse(input);
        const actor = await requireActor();
        // Feedback is the completed-session student's own opinion, never a staff proxy.
        const booking = await getBookingOwner(data.bookingId);
        if (!booking || booking.userId !== actor.id) throw new NotFoundError('Booking not found.');

        const stored = await submitBookingFeedback({
            bookingId: data.bookingId,
            ownerId: actor.id,
            rating: data.rating,
            comment: data.comment,
        });
        if (!stored) return fail('Feedback is available once per completed session.', 'CONFLICT');

        revalidatePath('/dashboard/bookings');
        return succeed({ id: data.bookingId }, 'Thanks for the feedback.');
    });
}
