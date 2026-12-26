import 'server-only';
import { createHash } from 'node:crypto';

type BookingSnapshot = {
    _id: unknown;
    status: string;
    scheduledAt?: Date | null;
    reservationRevision?: string | null;
    updatedAt?: Date | null;
};

function datePart(value: Date | null | undefined): unknown {
    if (value === undefined) return ['missing'];
    if (value === null) return ['null'];
    return value instanceof Date && Number.isFinite(value.getTime()) ? ['date', value.toISOString()] : ['invalid'];
}

/** Opaque optimistic concurrency revision, never an authorization credential.
 * Ownership is checked independently. Exact schedule, status and reservation
 * revision plus update timestamp ensure a stale form cannot act on a new slot. */
export function bookingActionRevision(value: BookingSnapshot): string {
    return createHash('sha256').update(JSON.stringify([
        String(value._id), value.status, datePart(value.scheduledAt),
        value.reservationRevision === undefined ? ['missing'] : value.reservationRevision,
        datePart(value.updatedAt),
    ])).digest('hex');
}

export function bookingAllowsOwnerActionRevision(value: BookingSnapshot): boolean {
    if (value.updatedAt != null && (!(value.updatedAt instanceof Date) || !Number.isFinite(value.updatedAt.getTime()))) return false;
    if (value.status === 'requested') return value.reservationRevision === undefined
        && (value.scheduledAt == null || (value.scheduledAt instanceof Date && Number.isFinite(value.scheduledAt.getTime())));
    return (value.status === 'confirmed' || value.status === 'rescheduled')
        && value.scheduledAt instanceof Date && Number.isFinite(value.scheduledAt.getTime());
}
