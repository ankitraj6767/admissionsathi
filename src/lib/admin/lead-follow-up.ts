import { formatAdminIstDateTime, parseAdminIstDateTime } from '@/lib/admin/booking-time';

export type FollowUpInput = { kind: 'omit' | 'clear' | 'invalid' } | { kind: 'set'; date: Date };

/** Empty explicitly clears; absent preserves. Timezone-less editor values are IST. */
export function parseLeadFollowUpInput(value: unknown): FollowUpInput {
    if (value === undefined) return { kind: 'omit' };
    if (value === '') return { kind: 'clear' };
    if (typeof value !== 'string' || value.length > 40) return { kind: 'invalid' };
    const date = parseAdminIstDateTime(value);
    return Number.isFinite(date.getTime()) ? { kind: 'set', date } : { kind: 'invalid' };
}

/** Minute UI display is intentional; untouched values are omitted entirely,
 * preserving even seconds/milliseconds of existing stored instants. */
export function leadFollowUpInputValue(value: unknown): string {
    return formatAdminIstDateTime(value).slice(0, 16);
}

export function changedLeadFollowUpInput(value: string, previousDisplay: string): string | undefined {
    return value === previousDisplay ? undefined : value;
}

export function recordedLeadFollowUpDate(value: unknown): Date | undefined {
    if (!(value instanceof Date) && typeof value !== 'string') return undefined;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isFinite(date.getTime()) ? date : undefined;
}

export function leadFollowUpHasChanged(input: FollowUpInput, previous: Date | undefined): boolean {
    if (input.kind === 'set') return previous?.getTime() !== input.date.getTime();
    return input.kind === 'clear' && previous !== undefined;
}
