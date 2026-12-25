import { LEAD_PRIORITIES, LEAD_STATUSES, BOOKING_STATUSES } from '@/config/constants';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { istDayWindow } from '@/lib/admin/booking-time';

export const FOLLOW_UP_LIMIT = 50;
export const OPEN_LEAD_STATUSES = LEAD_STATUSES.filter(value => !['converted', 'closed', 'lost'].includes(value));
export const OPEN_BOOKING_STATUSES = BOOKING_STATUSES.filter(value => ['requested', 'confirmed', 'rescheduled'].includes(value));
export const FOLLOW_UP_SCOPES = [
    { key: 'leads', label: 'Lead follow-ups', permission: 'lead.read' },
    { key: 'bookings', label: 'Counselling bookings', permission: 'counselling.read' },
] as const;
export type FollowUpScope = typeof FOLLOW_UP_SCOPES[number]['key'];
export type FollowUpActor = Pick<SessionActor, 'roles' | 'permissions'>;
const COMMON_FILTERS = [
    { key: 'overdue', label: 'Follow-up time passed' },
    { key: 'today', label: 'Follow-ups later today' },
    { key: 'upcoming', label: 'Follow-ups next 7 days' },
    { key: 'undated', label: 'No valid follow-up date' },
    { key: 'unassigned', label: 'No counsellor assignment' },
] as const;
const BOOKING_FILTERS = [
    { key: 'requested', label: 'Requests awaiting review' },
    { key: 'appointment-past', label: 'Confirmed start time passed' },
    { key: 'appointment-upcoming', label: 'Confirmed starts next 7 days' },
    { key: 'appointment-undated', label: 'Confirmed without valid start time' },
] as const;
export type FollowUpFilter = typeof COMMON_FILTERS[number]['key'] | typeof BOOKING_FILTERS[number]['key'];
export type FollowUpQuery = { family: FollowUpScope; filter: FollowUpFilter };
export function followUpFilters(family: FollowUpScope): ReadonlyArray<{ key: FollowUpFilter; label: string }> {
    return family === 'bookings' ? [...COMMON_FILTERS, ...BOOKING_FILTERS] : COMMON_FILTERS;
}
export function permittedFollowUpScopes(actor: FollowUpActor) {
    if (!isStaff(actor)) throw new AuthorizationError();
    return FOLLOW_UP_SCOPES.filter(scope => can(actor, scope.permission));
}
export function parseFollowUpQuery(params: Record<string, unknown>, actor: FollowUpActor): FollowUpQuery | null {
    const scopes = permittedFollowUpScopes(actor);
    const scope = params.family === undefined ? scopes[0] : scopes.find(item => item.key === params.family);
    if (!scope) return null;
    const filter = params.filter === undefined ? scope.key === 'bookings' ? 'requested' : 'overdue' : followUpFilters(scope.key).find(item => item.key === params.filter)?.key;
    return filter ? { family: scope.key, filter } : null;
}
export function followUpHref(family: FollowUpScope, filter?: FollowUpFilter) {
    return '/admin/follow-ups?' + new URLSearchParams({ family, ...(filter ? { filter } : {}) });
}
export function followUpWindows(now: Date) {
    const { end } = istDayWindow(now);
    return { now, nextMidnight: end, nextWeekEnd: new Date(end.getTime() + 7 * 86_400_000), appointmentWeekEnd: new Date(now.getTime() + 7 * 86_400_000) };
}

export type RawFollowUpRow = { _id?: unknown; reference?: unknown; status?: unknown; priority?: unknown; followUpAt?: unknown; scheduledAt?: unknown; assigned?: unknown; duplicate?: unknown; consent?: unknown; createdAt?: unknown };
export type FollowUpRow = {
    id: string; href: string; reference?: string; status: string; priority?: string; followUpAt?: string;
    scheduledAt?: string; assigned: boolean; duplicate: boolean; contactConsent: 'recorded' | 'not_recorded' | 'not_applicable'; createdAt?: string;
};
function objectId(value: unknown): string | null {
    const id = typeof value === 'string' ? value : value && typeof value === 'object' && 'toHexString' in value && typeof value.toHexString === 'function' ? value.toHexString() : '';
    return typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id) ? id : null;
}
function dateISO(value: unknown): string | undefined {
    return value instanceof Date && Number.isFinite(value.getTime()) ? value.toISOString() : undefined;
}
export const FOLLOW_UP_REFERENCE_PATTERN = { leads: '^AS[0-9]{9,14}$', bookings: '^BK(?:[0-9]{9,14}|[0-9]{4}[0-9A-F]{16})$' };
export function followUpRows(family: FollowUpScope, raw: RawFollowUpRow[]): FollowUpRow[] {
    const statuses = family === 'leads' ? LEAD_STATUSES : BOOKING_STATUSES;
    return raw.slice(0, FOLLOW_UP_LIMIT).flatMap(row => {
        const id = objectId(row._id);
        if (!id || typeof row.status !== 'string' || !(statuses as readonly string[]).includes(row.status)) return [];
        return [{
            id, href: '/admin/' + (family === 'leads' ? 'leads' : 'counselling') + '/' + id,
            reference: typeof row.reference === 'string' && new RegExp(FOLLOW_UP_REFERENCE_PATTERN[family]).test(row.reference) ? row.reference : undefined,
            status: row.status,
            priority: family === 'leads' && typeof row.priority === 'string' && (LEAD_PRIORITIES as readonly string[]).includes(row.priority) ? row.priority : undefined,
            assigned: row.assigned === true,
            followUpAt: dateISO(row.followUpAt),
            scheduledAt: family === 'bookings' ? dateISO(row.scheduledAt) : undefined,
            createdAt: dateISO(row.createdAt),
            duplicate: family === 'leads' && row.duplicate === true,
            contactConsent: family === 'bookings' ? 'not_applicable' : row.consent === true ? 'recorded' : 'not_recorded',
        }];
    });
}
