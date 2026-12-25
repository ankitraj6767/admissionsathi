import { formatCurrency, formatDate } from '@/lib/utils';
import { safeHref, safeWebUrl } from '@/lib/url';

const ACTIVE_BOOKING_STATUSES = new Set(['requested', 'confirmed', 'rescheduled']);

interface DashboardBooking {
    status: string;
    scheduledAt?: string | Date | null;
    durationMinutes?: number | null;
}

export function bookingTimestamp(value?: string | Date | null): number | null {
    if (!value) return null;
    const timestamp = value instanceof Date ? value.getTime() : Date.parse(value);
    return Number.isFinite(timestamp) ? timestamp : null;
}

export function isUpcomingBooking(booking: DashboardBooking, now: number): boolean {
    const timestamp = bookingTimestamp(booking.scheduledAt);
    return ACTIVE_BOOKING_STATUSES.has(booking.status) && timestamp !== null && timestamp > now;
}

/**
 * The recorded schedule window is not proof the meeting has started or anyone
 * is present. Missing or invalid duration cannot establish a current window.
 * Do not use this for cancellation/reschedule authorization.
 */
export function isWithinConfirmedBookingWindow(booking: DashboardBooking, now: number): boolean {
    const start = bookingTimestamp(booking.scheduledAt), duration = booking.durationMinutes;
    return (booking.status === 'confirmed' || booking.status === 'rescheduled')
        && start !== null && typeof duration === 'number' && Number.isInteger(duration)
        && duration >= 5 && duration <= 240 && now >= start && now < start + duration * 60_000;
}

/** Use only records already fetched for the authenticated student. Never infer a booking state. */
export function groupDashboardBookings<T extends DashboardBooking>(bookings: readonly T[], now: number) {
    const upcoming = bookings.filter(booking => isUpcomingBooking(booking, now))
        .sort((left, right) => bookingTimestamp(left.scheduledAt)! - bookingTimestamp(right.scheduledAt)!);
    const scheduledNow = bookings.filter(booking => isWithinConfirmedBookingWindow(booking, now))
        .sort((left, right) => bookingTimestamp(left.scheduledAt)! - bookingTimestamp(right.scheduledAt)!);
    const unscheduled = bookings.filter(booking => ACTIVE_BOOKING_STATUSES.has(booking.status) && bookingTimestamp(booking.scheduledAt) === null);
    const history = bookings.filter(booking => !upcoming.includes(booking) && !scheduledNow.includes(booking) && !unscheduled.includes(booking));
    return { scheduledNow, upcoming, unscheduled, history };
}

export function bookingDateLabel(value?: string | Date | null): string {
    if (bookingTimestamp(value) === null) return 'Scheduled time not recorded';
    return formatDate(value, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' IST';
}

export const BOOKING_STATUS_META: Record<string, { label: string; tone: 'green' | 'amber' | 'red' | 'neutral' | 'navy' }> = {
    requested: { label: 'Requested', tone: 'amber' },
    confirmed: { label: 'Confirmed', tone: 'green' },
    rescheduled: { label: 'Rescheduled', tone: 'amber' },
    completed: { label: 'Completed', tone: 'navy' },
    cancelled: { label: 'Cancelled', tone: 'red' },
    no_show: { label: 'No show', tone: 'neutral' },
};

export function bookingStatus(status: string) {
    return Object.hasOwn(BOOKING_STATUS_META, status) ? BOOKING_STATUS_META[status] : { label: 'Status not recorded', tone: 'neutral' as const };
}

export function dashboardWebLink(value?: string | null): string | null {
    const href = safeWebUrl(value);
    if (!href || !/^https?:\/\//i.test(href)) return null;
    try {
        const url = new URL(href);
        return url.hostname && !url.username && !url.password ? url.href : null;
    } catch {
        return null;
    }
}

export function dashboardInternalLink(value?: string | null): string | null {
    const href = safeHref(value);
    if (!href?.startsWith('/') || href.startsWith('//')) return null;
    try {
        const origin = 'https://dashboard.invalid';
        const url = new URL(href, origin);
        return url.origin === origin ? url.pathname + url.search + url.hash : null;
    } catch {
        return null;
    }
}

export function dashboardAmount(value?: number | null): string {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? formatCurrency(value) : 'Not recorded';
}

export function dashboardRate(value?: number | null): string {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? `${value}%` : 'Not recorded';
}

export function predictionCountLabel(value?: number | null): string {
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? `${value} recorded results` : 'Result count not recorded';
}

export function formatLoanTenure(months?: number): string {
    if (typeof months !== 'number' || !Number.isInteger(months) || months < 0) return 'Not recorded';
    const years = Math.floor(months / 12);
    const remainder = months % 12;
    return [years ? `${years} yr` : '', remainder || !years ? `${remainder} mo` : ''].filter(Boolean).join(' ');
}

const PREDICTION_INPUTS: Record<string, string> = {
    metricValue: 'Entered metric', category: 'Category', gender: 'Gender', homeState: 'Home state',
    quota: 'Quota', round: 'Round', branches: 'Branches', preferredStates: 'Preferred states', collegeType: 'College type',
};

export function predictionInputFacts(value: unknown): { label: string; value: string }[] {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
    const fields: Record<string, unknown> = value as Record<string, unknown>;
    return Object.entries(PREDICTION_INPUTS).flatMap(([key, label]) => {
        const input = fields[key];
        if (typeof input === 'number' && Number.isFinite(input)) return [{ label, value: input.toLocaleString('en-IN') }];
        if (typeof input === 'string' && input.trim()) return [{ label, value: input.trim() }];
        if (Array.isArray(input)) {
            const list = input.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
            return list.length ? [{ label, value: list.join(', ') }] : [];
        }
        return [];
    });
}

export const SAVED_TYPE_META: Record<string, { label: string; plural: string; icon: string }> = {
    college: { label: 'College', plural: 'Colleges', icon: 'Building2' },
    course: { label: 'Course', plural: 'Courses', icon: 'GraduationCap' },
    exam: { label: 'Exam', plural: 'Exams', icon: 'FileText' },
    article: { label: 'Article', plural: 'Articles', icon: 'Newspaper' },
    scholarship: { label: 'Scholarship', plural: 'Scholarships', icon: 'Award' },
    resource: { label: 'Resource', plural: 'Resources', icon: 'FileStack' },
    comparison: { label: 'Comparison', plural: 'Comparisons', icon: 'GitCompare' },
};

export function savedTypeMeta(type: string) {
    return Object.hasOwn(SAVED_TYPE_META, type) ? SAVED_TYPE_META[type] : { label: 'Saved item', plural: 'Other items', icon: 'Bookmark' };
}
