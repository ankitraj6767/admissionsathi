import { ConflictError } from '@/lib/action-helpers';
import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { istDayWindow } from './booking-time';

type Values = Record<string, unknown>;

export const RESERVING_BOOKING_STATUSES = ['confirmed', 'rescheduled'] as const;
export const BOOKING_SLOT_FIELDS = ['counsellor', 'scheduledAt', 'durationMinutes', 'mode', 'meetingLink', 'timezone'] as const;
export const MAX_BOOKING_DURATION = 240;

export interface BookingReservation {
    counsellorId: string;
    start: Date;
    end: Date;
    durationMinutes: number;
    mode: 'Video Call' | 'Phone Call';
    meetingLink?: string;
}

export function isReservingBookingStatus(value: unknown): boolean {
    return (RESERVING_BOOKING_STATUSES as readonly unknown[]).includes(value);
}

function dateValue(value: unknown): Date | undefined {
    const date = value instanceof Date ? value : typeof value === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? new Date(value) : undefined;
    return date && Number.isFinite(date.getTime()) ? date : undefined;
}

function fieldValue(field: string, value: unknown): string | number | null {
    if (value === undefined || value === null || value === '') return null;
    if (field === 'scheduledAt') return dateValue(value)?.getTime() ?? String(value);
    if (field === 'counsellor') return String(value);
    return typeof value === 'number' ? value : String(value).trim();
}

function changed(field: string, previous: Values | null, patch: Values): boolean {
    return Object.hasOwn(patch, field) && fieldValue(field, previous?.[field]) !== fieldValue(field, patch[field]);
}

/** Accept a meaningful public HTTPS meeting URL; no network verification is implied. */
export function validMeetingUrl(value: unknown): string | undefined {
    const safe = safeCatalogueEvidenceUrl(value);
    if (!safe) return undefined;
    const parsed = new URL(safe);
    let path: string;
    try { path = decodeURIComponent(parsed.pathname).replace(/^\/|\/$/g, ''); } catch { return undefined; }
    if (!path && ![...parsed.searchParams.keys()].some((key) => /^(?:room|meeting(?:id)?|join|id)$/i.test(key))) return undefined;
    if (/(?:^|[/_-])(?:placeholder|sample|dummy|example|test|demo|your-meeting(?:-id|-link)?|meeting-id)(?:$|[/_-])/i.test(path)) return undefined;
    return parsed.href;
}

/**
 * Only new reservations or materially changed reserved slots need a new fence.
 * An unchanged historical record (even a legacy incomplete one) is editable
 * for notes and cancellation; no phantom new confirmation is manufactured.
 */
export function bookingReservationForMutation(previous: Values | null, patch: Values, now = new Date()): BookingReservation | null {
    const next = { ...previous, ...patch };
    const status = next.status ?? 'requested';
    if (!isReservingBookingStatus(status)) return null;
    const material = !previous || status !== previous.status || BOOKING_SLOT_FIELDS.some((field) => changed(field, previous, patch));
    if (!material) return null;

    const counsellorId = String(next.counsellor ?? '');
    if (!/^[0-9a-f]{24}$/i.test(counsellorId)) throw new ConflictError('Assign an active counsellor before confirming this booking.');
    const start = dateValue(next.scheduledAt);
    if (!start || start.getTime() <= now.getTime() || start.getUTCSeconds() !== 0 || start.getUTCMilliseconds() !== 0) {
        throw new ConflictError('Choose a valid future session start on an exact minute (IST).');
    }
    const durationMinutes = next.durationMinutes;
    if (typeof durationMinutes !== 'number' || !Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > MAX_BOOKING_DURATION) {
        throw new ConflictError('Enter a whole-number session duration between 5 and 240 minutes.');
    }
    const mode = next.mode;
    if (mode !== 'Video Call' && mode !== 'Phone Call') throw new ConflictError('Choose Video Call or Phone Call before confirming.');
    const meetingLink = mode === 'Video Call' ? validMeetingUrl(next.meetingLink) : undefined;
    if (mode === 'Video Call' && !meetingLink) throw new ConflictError('A video confirmation requires a real public HTTPS meeting link, not a placeholder.');
    return { counsellorId, start, end: new Date(start.getTime() + durationMinutes * 60_000), durationMinutes, mode, meetingLink };
}

interface AvailabilityWindow { weekday?: unknown; startTime?: unknown; endTime?: unknown; isActive?: unknown }
function minutes(value: unknown): number | undefined {
    if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return undefined;
    const [h,m] = value.split(':').map(Number);
    return h * 60 + m;
}

export function validateCounsellorWindow(reservation: BookingReservation, counsellor: { availability?: AvailabilityWindow[]; sessionModes?: string[] }, now = new Date()) {
    if (reservation.start <= now) throw new ConflictError('The requested session start has already passed. Choose a future time.');
    if (Array.isArray(counsellor.sessionModes) && counsellor.sessionModes.length && !counsellor.sessionModes.includes(reservation.mode)) {
        throw new ConflictError('The selected counsellor does not offer this session mode.');
    }
    const { weekday, minute } = istDayWindow(reservation.start);
    const end = minute + reservation.durationMinutes;
    const covers = counsellor.availability?.some((window) => {
        const from = minutes(window.startTime), to = minutes(window.endTime);
        return window.isActive === true && window.weekday === weekday && from !== undefined && to !== undefined && minute >= from && end <= to;
    });
    if (!covers) throw new ConflictError('The session must fit an active counsellor availability window in IST. Configure availability or choose another slot.');
}

/** Apply safe link state without inventing meeting data. Releasing a reservation clears its old link. */
export function prepareBookingPatch(previous: Values | null, patch: Values, reservation: BookingReservation | null): void {
    if (reservation) {
        patch.timezone = 'Asia/Kolkata';
        patch.meetingLink = reservation.meetingLink;
        return;
    }
    if (previous && isReservingBookingStatus(previous.status) && Object.hasOwn(patch, 'status') && !isReservingBookingStatus(patch.status)) {
        if (patch.status === 'requested' || patch.status === 'cancelled') patch.meetingLink = undefined;
        return;
    }
    if (changed('meetingLink', previous, patch) && patch.meetingLink) {
        const link = validMeetingUrl(patch.meetingLink);
        if (!link) throw new ConflictError('Use a real public HTTPS meeting URL or clear the field.');
        patch.meetingLink = link;
    }
}
