import { createHash, randomBytes } from 'node:crypto';
import { validMeetingUrl } from '@/lib/admin/booking-confirmation';

export const APPOINTMENT_EVENTS = ['booking.confirmed', 'booking.rescheduled', 'booking.reminder'] as const;
type AppointmentEvent = typeof APPOINTMENT_EVENTS[number];
type NoticeChannel = 'email' | 'in_app';
const REMINDER_LEAD_MS = 24 * 60 * 60 * 1000;
const REVISION = /^[a-f0-9]{32}$/;
const OBJECT_ID = /^[a-f0-9]{24}$/i;

export interface AppointmentBooking {
    _id: unknown; user?: unknown; lead?: unknown; reference: string; studentName?: string; phone?: string; email?: string;
    status: string; scheduledAt?: Date; counsellor?: unknown; durationMinutes?: number; mode?: string;
    meetingLink?: string; timezone?: string; reservationRevision?: string; source?: string; idempotencyKey?: string;
}
export interface AppointmentLead {
    _id: unknown; user?: unknown; source?: string; idempotencyKey?: string; phone?: string; email?: string;
    consent?: { given?: boolean; givenAt?: Date; textVersion?: string }; isDeleted?: boolean;
}
export interface AppointmentBinding {
    bookingId: string; revision: string; status: 'confirmed' | 'rescheduled'; scheduledAt: string;
    counsellorId: string; durationMinutes: number; mode: 'Video Call' | 'Phone Call'; digest: string;
}
/** Internal post-commit handoff. Contains only opaque slot identity, not contact/link. */
export type AppointmentDispatchTicket = Pick<AppointmentBinding, 'bookingId' | 'revision' | 'status' | 'scheduledAt' | 'digest'>;
export type AppointmentConfirmationChannel = NoticeChannel;
export interface AppointmentOutboxReceipt {
    queued: number;
    confirmation?: AppointmentDispatchTicket;
}

interface AppointmentNotification {
    _id: unknown; event: string; channel: string; audience: string; user?: unknown; dedupeKey?: string;
    payload?: Record<string, unknown>;
}

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
export const newReservationRevision = () => randomBytes(16).toString('hex');
const id = (value: unknown) => value == null ? '' : String(value);
const boundedEmail = (value: unknown) => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? value.trim().toLowerCase() : '';
const validDate = (value: unknown): value is Date => value instanceof Date && Number.isFinite(value.getTime());

export function isAppointmentNoticeEvent(value: unknown): value is AppointmentEvent {
    return (APPOINTMENT_EVENTS as readonly unknown[]).includes(value);
}

/** Evidence is limited to an actual original service request; no inferred consent from a manual booking or optional marketing fields. */
export function hasAppointmentConsent(booking: AppointmentBooking, lead: AppointmentLead | null, now = new Date()): boolean {
    return Boolean(lead && !lead.isDeleted && booking.source === 'website' && booking.idempotencyKey
        && id(booking.lead) === id(lead._id) && lead.source === 'counselling_page'
        && lead.idempotencyKey === booking.idempotencyKey + '-lead'
        && id(booking.user) === id(lead.user) && lead.consent?.given === true
        && validDate(lead.consent.givenAt) && lead.consent.givenAt <= now && lead.consent.textVersion
        && typeof booking.phone === 'string' && booking.phone.trim() && booking.phone.trim() === lead.phone?.trim()
        && (booking.email?.trim().toLowerCase() ?? '') === (lead.email?.trim().toLowerCase() ?? ''));
}

export function appointmentBinding(booking: AppointmentBooking): AppointmentBinding | null {
    const bookingId = id(booking._id), counsellorId = id(booking.counsellor);
    if (!OBJECT_ID.test(bookingId) || !OBJECT_ID.test(counsellorId) || !REVISION.test(booking.reservationRevision ?? '')
        || (booking.status !== 'confirmed' && booking.status !== 'rescheduled')
        || !validDate(booking.scheduledAt) || booking.timezone !== 'Asia/Kolkata'
        || typeof booking.durationMinutes !== 'number' || !Number.isInteger(booking.durationMinutes) || booking.durationMinutes < 5 || booking.durationMinutes > 240
        || (booking.mode !== 'Video Call' && booking.mode !== 'Phone Call')
        || (booking.mode === 'Video Call' && !validMeetingUrl(booking.meetingLink))) return null;
    const digest = hash(JSON.stringify([
        bookingId, booking.reservationRevision, booking.status, booking.scheduledAt.toISOString(), counsellorId,
        booking.durationMinutes, booking.mode, booking.timezone, booking.mode === 'Video Call' ? validMeetingUrl(booking.meetingLink) : '',
        id(booking.user), id(booking.lead), booking.reference, booking.studentName ?? '', booking.phone ?? '', booking.email ?? '',
    ]));
    return {
        bookingId, revision: booking.reservationRevision!, status: booking.status,
        scheduledAt: booking.scheduledAt.toISOString(), counsellorId, durationMinutes: booking.durationMinutes, mode: booking.mode, digest,
    };
}

export function appointmentNoticeKey(binding: Pick<AppointmentBinding, 'bookingId' | 'revision'>, event: AppointmentEvent, channel: NoticeChannel): string {
    return `appointment-v1-${binding.bookingId}-${binding.revision}-${event.slice('booking.'.length)}-${channel}`;
}

export function appointmentConfirmationTicket(binding: AppointmentBinding): AppointmentDispatchTicket {
    return { bookingId: binding.bookingId, revision: binding.revision, status: binding.status, scheduledAt: binding.scheduledAt, digest: binding.digest };
}

/** Exact, immutable confirmation target only. No reminder, other revision, or global queue filter. */
export function appointmentConfirmationClaimTarget(ticket: AppointmentDispatchTicket, channel: AppointmentConfirmationChannel) {
    if (!ticket || !OBJECT_ID.test(ticket.bookingId) || !REVISION.test(ticket.revision) || !/^[a-f0-9]{64}$/.test(ticket.digest)
        || (ticket.status !== 'confirmed' && ticket.status !== 'rescheduled') || (channel !== 'email' && channel !== 'in_app')
        || typeof ticket.scheduledAt !== 'string') return null;
    const start = new Date(ticket.scheduledAt);
    if (!Number.isFinite(start.getTime()) || start.toISOString() !== ticket.scheduledAt) return null;
    const event = ticket.status === 'confirmed' ? 'booking.confirmed' : 'booking.rescheduled';
    const dedupeKey = appointmentNoticeKey(ticket, event, channel);
    return {
        _id: hash(dedupeKey).slice(0, 24), dedupeKey, event, channel, audience: 'user',
        'payload.appointment.bookingId': ticket.bookingId, 'payload.appointment.revision': ticket.revision,
        'payload.appointment.status': ticket.status, 'payload.appointment.scheduledAt': ticket.scheduledAt,
        'payload.appointment.digest': ticket.digest,
    };
}

export function appointmentQueuedNoticeFilter(bookingId: string, revision?: string) {
    const conditions: Record<string, unknown>[] = [
        { event: 'booking.confirmed', dedupeKey: { $in: [`booking-email-${bookingId}`, `booking-wa-${bookingId}`] } },
        { event: 'booking.reminder', dedupeKey: `booking-reminder-${bookingId}` },
    ];
    if (revision && REVISION.test(revision)) {
        for (const event of APPOINTMENT_EVENTS) conditions.push({
            event,
            dedupeKey: { $in: (['email', 'in_app'] as const).map(channel => appointmentNoticeKey({ bookingId, revision }, event, channel)) },
        });
    }
    return { state: 'queued', $or: conditions };
}

function scheduledLabel(value: string): string {
    return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) + ' IST';
}

function noticeCopy(binding: AppointmentBinding, booking: AppointmentBooking, event: AppointmentEvent) {
    const reminder = event === 'booking.reminder';
    const title = reminder ? 'Your counselling session is approaching' : binding.status === 'rescheduled' ? 'Your counselling session has been rescheduled' : 'Your counselling session is confirmed';
    const body = `${reminder ? 'Reminder: your confirmed' : binding.status === 'rescheduled' ? 'Your rescheduled' : 'Your confirmed'} counselling session (${booking.reference}) is on ${scheduledLabel(binding.scheduledAt)} for ${binding.durationMinutes} minutes (${binding.mode}).`;
    return { title, body };
}

/** Build deterministic outbox rows from the persisted reservation and consent. No meeting link is stored in body, payload or actionUrl. */
export function buildAppointmentNoticeRows(booking: AppointmentBooking, lead: AppointmentLead | null, now = new Date()) {
    const binding = appointmentBinding(booking);
    if (!binding || !hasAppointmentConsent(booking, lead, now) || new Date(binding.scheduledAt) <= now) return [];
    const email = boundedEmail(booking.email);
    const channels: NoticeChannel[] = [...(email ? ['email' as const] : []), ...(OBJECT_ID.test(id(booking.user)) ? ['in_app' as const] : [])];
    const reminderAt = new Date(new Date(binding.scheduledAt).getTime() - REMINDER_LEAD_MS);
    const events: { event: AppointmentEvent; scheduledFor: Date }[] = [
        { event: binding.status === 'rescheduled' ? 'booking.rescheduled' : 'booking.confirmed', scheduledFor: now },
        ...(reminderAt > now ? [{ event: 'booking.reminder' as const, scheduledFor: reminderAt }] : []),
    ];
    return events.flatMap(({ event, scheduledFor }) => channels.map(channel => {
        const dedupeKey = appointmentNoticeKey(binding, event, channel);
        const copy = noticeCopy(binding, booking, event);
        return {
            _id: hash(dedupeKey).slice(0, 24), ...(booking.user ? { user: id(booking.user) } : {}), audience: 'user' as const,
            event, channel, title: copy.title, body: copy.body + (booking.user ? ' Check your dashboard for current session details.' : ''),
            ...(booking.user ? { actionUrl: '/dashboard/bookings' } : {}),
            payload: { appointment: binding, ...(channel === 'email' ? { to: email } : {}) },
            state: 'queued' as const, scheduledFor, attempts: 0, dedupeKey,
        };
    }));
}

export type CurrentAppointmentDecision =
    | { allowed: false; reason: string }
    | { allowed: true; title: string; body: string; actionUrl?: string; actionLabel?: string };
const deny = (): CurrentAppointmentDecision => ({ allowed: false, reason: 'Appointment is no longer current or lacks matching service consent' });

/** Fail closed on unbound legacy notices, wrong ticket/event/contact/owner, released/expired/revised slots. */
export function currentAppointmentDecision(notification: AppointmentNotification, booking: AppointmentBooking | null, lead: AppointmentLead | null, now = new Date()): CurrentAppointmentDecision {
    if (!isAppointmentNoticeEvent(notification.event) || notification.audience !== 'user' || !booking || !hasAppointmentConsent(booking, lead, now)
        || (notification.channel !== 'email' && notification.channel !== 'in_app')) return deny();
    const stored = notification.payload?.appointment;
    const binding = appointmentBinding(booking);
    if (!binding || !stored || typeof stored !== 'object' || new Date(binding.scheduledAt) <= now) return deny();
    for (const [key, value] of Object.entries(binding)) if ((stored as Record<string, unknown>)[key] !== value) return deny();
    if (id(notification.user) !== id(booking.user)
        || notification.dedupeKey !== appointmentNoticeKey(binding, notification.event, notification.channel)
        || id(notification._id) !== hash(notification.dedupeKey).slice(0, 24)
        || (notification.event === 'booking.confirmed' && binding.status !== 'confirmed')
        || (notification.event === 'booking.rescheduled' && binding.status !== 'rescheduled')) return deny();
    if (notification.channel === 'email' && (!boundedEmail(booking.email) || notification.payload?.to !== boundedEmail(booking.email))) return deny();
    if (notification.channel === 'in_app' && !OBJECT_ID.test(id(booking.user))) return deny();
    const copy = noticeCopy(binding, booking, notification.event);
    // Meeting links can contain passcodes. Resolve them from the current
    // reservation for the consented guest email only, never persist in the queue.
    const meeting = !booking.user && notification.channel === 'email' && binding.mode === 'Video Call' ? validMeetingUrl(booking.meetingLink) : undefined;
    return {
        allowed: true, title: copy.title,
        body: copy.body + (booking.user ? ' Check your dashboard for current session details.' : meeting ? `\n\nJoin your confirmed video session: ${meeting}` : ''),
        ...(booking.user ? { actionUrl: '/dashboard/bookings', actionLabel: 'View your booking' } : meeting ? { actionUrl: meeting, actionLabel: 'Join video session' } : {}),
    };
}

export function appointmentNoticeBookingId(notification: AppointmentNotification): string | null {
    const binding = notification.payload?.appointment;
    if (!binding || typeof binding !== 'object') return null;
    const value = (binding as Record<string, unknown>).bookingId;
    return typeof value === 'string' && OBJECT_ID.test(value) ? value : null;
}
