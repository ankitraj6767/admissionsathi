import { parseAdminIstDateTime } from '@/lib/admin/booking-time';

/** API values must unambiguously identify an instant. Reuse the validated
 * calendar parser, which rejects JS Date rollover, non-ISO and invalid offset. */
export function parseExplicitBookingTime(value: unknown): Date {
    return typeof value === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(value)
        ? parseAdminIstDateTime(value) : new Date(NaN);
}

/** Student datetime-local inputs are India wall time, not device zone. */
export function parseStudentIstTime(value: unknown): Date {
    return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)
        ? parseAdminIstDateTime(value) : new Date(NaN);
}

export function bookingDuration(value: unknown): number | null {
    // Legacy missing duration uses the model's ordinary default; malformed
    // explicit duration is not converted into a fictitious preference.
    const duration = value === undefined ? 30 : value;
    return typeof duration === 'number' && Number.isInteger(duration) && duration >= 5 && duration <= 240 ? duration : null;
}

function minute(value: unknown): number | null {
    if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
    const [hour, minutes] = value.split(':').map(Number);
    return hour * 60 + minutes;
}

export function validRequestWindow(slot: { startTime: unknown; endTime: unknown; isActive: unknown }, duration: number) {
    const from = minute(slot.startTime), to = minute(slot.endTime);
    return slot.isActive === true && from !== null && to !== null && from + duration <= to;
}

/** Fail closed if any recorded reserved interval has unusable time/length. */
export function reservationIntervals(rows: readonly { scheduledAt: Date; durationMinutes: number }[]) {
    const result: { start: number; end: number }[] = [];
    for (const row of rows) {
        const start = row.scheduledAt instanceof Date ? row.scheduledAt.getTime() : NaN;
        const duration = row.durationMinutes === undefined ? null : bookingDuration(row.durationMinutes);
        if (!Number.isFinite(start) || duration === null) return null;
        result.push({ start, end: start + duration * 60_000 });
    }
    return result;
}
