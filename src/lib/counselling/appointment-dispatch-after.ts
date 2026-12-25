import 'server-only';
import { after } from 'next/server';
import { logger } from '@/lib/logger';
import type { AppointmentDispatchTicket } from '@/lib/counselling/appointment-notice';

/** Called only with a ticket returned by a successfully committed reservation. */
export function scheduleAppointmentConfirmationDispatch(ticket?: AppointmentDispatchTicket): void {
    if (!ticket) return;
    try {
        after(async () => {
            try {
                const { dispatchAppointmentConfirmation } = await import('@/services/notification.service');
                await dispatchAppointmentConfirmation(ticket);
            } catch {
                // Unclaimed rows remain queued. Claimed rows follow the same
                // worker retry/ambiguity policy as cron; do not replay blindly.
                logger.warn('booking.confirmation_after_failed');
            }
        });
    } catch {
        // No active request context? Preserve the committed booking/outbox;
        // the existing daily cron remains the fallback.
        logger.warn('booking.confirmation_after_unavailable');
    }
}
