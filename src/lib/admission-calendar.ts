/** Source-backed public admission calendar; no personal planner dates. */
export const ADMISSION_CATEGORIES = [
    'Engineering', 'Medical', 'University Entrance', 'Management', 'Law',
    'Computer Applications', 'Pharmacy', 'Scholarships',
] as const;

export type AdmissionCategory = (typeof ADMISSION_CATEGORIES)[number];
export type AdmissionEventKind = 'exam' | 'scholarship';
export type CalendarView = 'upcoming' | 'past' | 'all';
export type CalendarConfidence = 'all' | 'confirmed' | 'tentative';
export type AdmissionEventStatus = 'upcoming' | 'current' | 'past';

export interface AdmissionCalendarEvent {
    id: string;
    kind: AdmissionEventKind;
    category: AdmissionCategory;
    subject: string;
    title: string;
    authority: string;
    cycle: string;
    start: string;
    end?: string;
    /** Dates explicitly described as application/registration/correction windows. */
    isApplicationWindow: boolean;
    tentative: boolean;
    sourceUrl: string;
    portalUrl: string;
    reviewedOn: string;
    note?: string;
    detailHref?: string;
}

export interface AdmissionCalendarCycle {
    subject: string;
    category: AdmissionCategory;
    portalUrl: string;
    sourceUrl: string;
    note: string;
    datedCount: number;
}

export interface AdmissionCalendarData {
    examReviewDate: string;
    scholarshipReviewDate: string;
    events: AdmissionCalendarEvent[];
    examCycles: AdmissionCalendarCycle[];
}

export interface AdmissionDate {
    raw: string;
    day: string;
    precision: 'date' | 'time';
    /** For comparisons only: date-only timestamps use the start of the IST calendar day. */
    time: number;
}

export const IST_OFFSET_MS = 330 * 60_000;
export const CALENDAR_DAY_MS = 86_400_000;

/** Accept only source manifest formats: Indian calendar date or explicit IST time.
 * Date-only precision is never converted into an asserted midnight opening/closure. */
export function parseAdmissionDate(raw: unknown): AdmissionDate | null {
    if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}\+05:30)?$/.test(raw)) return null;
    const dateOnly = raw.length === 10;
    const time = new Date(dateOnly ? raw + 'T00:00:00+05:30' : raw).getTime();
    if (!Number.isFinite(time)) return null;
    const local = new Date(time + IST_OFFSET_MS).toISOString();
    if (local.slice(0, dateOnly ? 10 : 19) !== raw.slice(0, dateOnly ? 10 : 19)) return null;
    return { raw, day: raw.slice(0, 10), precision: dateOnly ? 'date' : 'time', time };
}

const dayFormatter = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' });
const timeFormatter = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true });
const secondFormatter = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true });

export function indianCalendarDay(time: number): string {
    if (!Number.isFinite(time)) return '';
    return new Date(time + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function formatAdmissionDate(raw: string): string {
    const parsed = parseAdmissionDate(raw);
    if (!parsed) return 'Date not verified';
    const date = new Date(parsed.time);
    if (parsed.precision === 'date') return dayFormatter.format(date);
    const formatter = raw.slice(17, 19) === '00' ? timeFormatter : secondFormatter;
    return dayFormatter.format(date) + ', ' + formatter.format(date).toUpperCase() + ' IST';
}

export function formatAdmissionRange(event: AdmissionCalendarEvent): string {
    const start = formatAdmissionDate(event.start);
    const end = event.end ? formatAdmissionDate(event.end) : null;
    return end && event.end !== event.start ? start + ' to ' + end : start;
}

export function admissionPrecisionNote(event: AdmissionCalendarEvent): string {
    const start = parseAdmissionDate(event.start);
    const end = parseAdmissionDate(event.end);
    if (start?.precision === 'date' && (!end || end.precision === 'date')) return 'Date-only source; no cutoff time is inferred.';
    if (end && start && end.precision !== start.precision) return 'Only the stated clock time is shown. The other boundary has date-only precision.';
    return 'Clock time as listed by the issuer, shown in IST.';
}

export function admissionEventBounds(event: AdmissionCalendarEvent): { start: number; close: number; hasDuration: boolean } | null {
    const start = parseAdmissionDate(event.start);
    const end = event.end ? parseAdmissionDate(event.end) : start;
    if (!start || !end) return null;
    // Date-only dates remain in the current-day view through that IST day.
    // This is visibility logic only, not an inferred official closing time.
    const close = end.time + (end.precision === 'date' ? CALENDAR_DAY_MS : 0);
    if (close < start.time || (close === start.time && end.precision === 'date')) return null;
    return { start: start.time, close, hasDuration: close > start.time };
}

export function admissionEventStatus(event: AdmissionCalendarEvent, now: number): AdmissionEventStatus {
    const bounds = admissionEventBounds(event);
    if (!bounds || !Number.isFinite(now)) return 'past';
    if (now < bounds.start) return 'upcoming';
    if (bounds.hasDuration && now < bounds.close) return 'current';
    if (!bounds.hasDuration && now === bounds.start) return 'current';
    return 'past';
}

export function admissionStatusLabel(event: AdmissionCalendarEvent, now: number): string {
    const status = admissionEventStatus(event, now);
    if (status === 'upcoming') return 'Upcoming';
    if (status === 'past') return 'Past recorded date';
    return event.end ? 'Within recorded dates' : (parseAdmissionDate(event.start)?.precision === 'date' ? 'Today in India' : 'Recorded time reached');
}

export interface AdmissionCalendarFilters {
    view: CalendarView;
    category: 'all' | AdmissionCategory;
    confidence: CalendarConfidence;
    query: string;
    /** Month overlapping the recorded source date range, not a predicted date. */
    month?: string;
}

function monthIndex(month: string): number | null {
    if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) return null;
    return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;
}

export function admissionCalendarMonths(events: readonly AdmissionCalendarEvent[]): string[] {
    const months = new Set<string>();
    for (const event of events) {
        if (!admissionEventBounds(event)) continue;
        const first = monthIndex(event.start.slice(0, 7))!;
        const last = monthIndex((event.end ?? event.start).slice(0, 7))!;
        // The reviewed manifest spans a small set of cycles. Bound malformed
        // extremely long ranges defensively without inventing boundary dates.
        const indexes = last - first <= 120 ? Array.from({ length: last - first + 1 }, (_, i) => first + i) : [first, last];
        for (const index of indexes) {
            months.add(String(Math.floor(index / 12)).padStart(4, '0') + '-' + String(index % 12 + 1).padStart(2, '0'));
        }
    }
    return [...months].sort();
}

export function formatAdmissionMonth(month: string): string {
    if (monthIndex(month) === null) return 'Unknown month';
    return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(month + '-01T00:00:00Z'));
}

export function filterAdmissionCalendar(events: readonly AdmissionCalendarEvent[], filters: AdmissionCalendarFilters, now: number): AdmissionCalendarEvent[] {
    const query = filters.query.trim().toLowerCase();
    const filtered = events.filter((event) => {
        if (!admissionEventBounds(event)) return false;
        if (filters.month && filters.month !== 'all') {
            const month = monthIndex(filters.month);
            const first = monthIndex(event.start.slice(0, 7))!;
            const last = monthIndex((event.end ?? event.start).slice(0, 7))!;
            if (month === null || month < first || month > last) return false;
        }
        const status = admissionEventStatus(event, now);
        if (filters.view === 'upcoming' && status === 'past') return false;
        if (filters.view === 'past' && status !== 'past') return false;
        if (filters.category !== 'all' && event.category !== filters.category) return false;
        if (filters.confidence === 'tentative' && !event.tentative) return false;
        if (filters.confidence === 'confirmed' && event.tentative) return false;
        return !query || [event.subject, event.title, event.authority, event.category, event.cycle]
            .join(' ').toLowerCase().includes(query);
    });
    return filtered.sort((a, b) => {
        const aa = admissionEventBounds(a)!;
        const bb = admissionEventBounds(b)!;
        if (filters.view === 'past') return bb.close - aa.close || a.id.localeCompare(b.id);
        const nextA = filters.view === 'upcoming' && admissionEventStatus(a, now) === 'current' ? aa.close : aa.start;
        const nextB = filters.view === 'upcoming' && admissionEventStatus(b, now) === 'current' ? bb.close : bb.start;
        return nextA - nextB || a.id.localeCompare(b.id);
    });
}
