import type { Permission } from '@/config/permissions';
import { safeCatalogueEvidenceUrl } from '@/lib/catalogue-quality';
import { validPublicEvidenceUrl } from '@/lib/admin/source-claims';

export const SOURCE_SCAN_LIMIT = 600;
export const SOURCE_PAGE_SIZE = 20;
export const MAX_FEE_SCHEDULES = 20;
const DAY_MS = 86_400_000;

export const SOURCE_FAMILIES = [
    { key: 'programmes', label: 'Programme / admissions', permission: 'college.read', interval: 90, scope: 'Active programme records', editor: '/admin/programmes' },
    { key: 'fees', label: 'Fee schedules', permission: 'college.read', interval: 180, scope: 'Active programme records; up to 20 schedule metadata rows per programme', editor: '/admin/programmes' },
    { key: 'rankings', label: 'Ranking references', permission: 'college.read', interval: 365, scope: 'Active historical ranking records', editor: '/admin/rankings' },
    { key: 'exam-dates', label: 'Exam calendar', permission: 'exam.read', interval: 30, scope: 'Active upcoming, ongoing or undated calendar records; past dated events excluded', editor: '/admin/exam-dates' },
    { key: 'scholarships', label: 'Scholarships', permission: 'scholarship.manage', interval: 30, scope: 'Published schemes with non-expired or unrecorded deadlines; past recorded deadlines excluded', editor: '/admin/scholarships' },
    { key: 'lenders', label: 'Lender identity', permission: 'loan.manage', interval: 180, scope: 'Published lender identity records only, not verified loan terms', editor: '/admin/loan-providers' },
] as const satisfies readonly { key: string; label: string; permission: Permission; interval: number; scope: string; editor: string }[];
export type SourceFamily = typeof SOURCE_FAMILIES[number];
export const SOURCE_FILTERS = [
    { key: 'review', label: 'Any review indicator' }, { key: 'overdue', label: 'Recheck interval exceeded' },
    { key: 'undated', label: 'Missing, invalid or future review date' }, { key: 'no-gaps', label: 'No listed gaps' }, { key: 'all', label: 'All inspected records' },
] as const;
type SourceFilter = typeof SOURCE_FILTERS[number]['key'];

export interface FreshnessQuery { family: SourceFamily['key']; q: string; filter: SourceFilter; page: number }
export function parseFreshnessQuery(params: Record<string, string | string[] | undefined>, allowed: SourceFamily[]): FreshnessQuery | null {
    const family = allowed.find(item => item.key === params.family) ?? allowed[0];
    if (!family) return null;
    const q = typeof params.q === 'string' ? params.q.trim().slice(0, 80) : '';
    const filter = SOURCE_FILTERS.find(item => item.key === params.filter)?.key ?? 'review';
    const page = typeof params.page === 'string' && /^\d{1,3}$/.test(params.page)
        ? Math.min(SOURCE_SCAN_LIMIT / SOURCE_PAGE_SIZE, Math.max(1, Number(params.page))) : 1;
    return { family: family.key, q, filter, page };
}

export function freshnessHref(query: FreshnessQuery, patch: Partial<FreshnessQuery> = {}): string {
    const merged = { ...query, ...patch };
    const params = new URLSearchParams({ family: merged.family, filter: merged.filter });
    if (merged.q) params.set('q', merged.q);
    if (merged.page > 1) params.set('page', String(merged.page));
    return '/admin/catalogue-quality/freshness?' + params.toString();
}

export function indiaToday(now: Date): string {
    return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}
export function indiaDayStart(now: Date): Date {
    return new Date(new Date(indiaToday(now) + 'T00:00:00.000Z').getTime() - 330 * 60_000);
}

export type ReviewDate = { state: 'unknown' | 'invalid' | 'future' | 'recent' | 'overdue'; day?: string; ageDays?: number };
function calendarDay(value: unknown): string | undefined {
    if (value instanceof Date && Number.isFinite(value.getTime())) {
        const day = value.toISOString().slice(0, 10);
        return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined;
    }
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    const date = new Date(value + 'T00:00:00.000Z');
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : undefined;
}

/** Actual stored retrieval date, never updatedAt/ranking year. India calendar-day age. */
export function reviewDate(value: unknown, interval: number, now: Date): ReviewDate {
    if (value === undefined || value === null || value === '') return { state: 'unknown' };
    const day = calendarDay(value);
    if (!day) return { state: 'invalid' };
    const ageDays = (Date.parse(indiaToday(now)) - Date.parse(day)) / DAY_MS;
    if (ageDays < 0) return { state: 'future', day };
    return { state: ageDays > interval ? 'overdue' : 'recent', day, ageDays };
}

export interface SourceLink { label: string; href?: string }
export interface RawSource { label: string; value?: unknown }
export interface RawFeeSchedule { source?: unknown; retrievedOn?: unknown; cycle?: unknown; historical?: unknown; hasFacts?: boolean }
export interface RawFreshnessRecord {
    _id: unknown; title: string; status?: string; context?: string; retrieval?: unknown;
    sources?: RawSource[]; notePresent?: boolean; sourceIdentityPresent?: boolean; admissionKnown?: boolean; admissionOpen?: boolean;
    eventDate?: unknown; tentative?: boolean; deadline?: unknown; sourceScope?: unknown;
    schedules?: RawFeeSchedule[]; scheduleCount?: number;
}
export interface FeeFreshness { date: ReviewDate; source: SourceLink; cycle?: string; historical: boolean; hasFacts: boolean }
export interface FreshnessRow {
    id: string; title: string; context: string; href: string; status: string; date: ReviewDate;
    links: SourceLink[]; gaps: string[]; overdue: boolean; undated: boolean; schedules?: FeeFreshness[]; scheduleCount?: number;
}

function sourceLink(label: string, value: unknown): SourceLink {
    if (!validPublicEvidenceUrl(value)) return { label };
    const href = safeCatalogueEvidenceUrl(value);
    if (!href) return { label };
    const url = new URL(href);
    const privateKey = /^(?:email|phone|mobile|contact|candidate[_-]?id|student[_-]?id|application[_-]?id|registration[_-]?id|roll[_-]?(?:no|number))$/i;
    if ([...url.searchParams.keys(), ...new URLSearchParams(url.hash.slice(1)).keys()].some(key => privateKey.test(key))) return { label };
    return { label, href };
}
function recordedEventDay(value: unknown): string | undefined {
    return value instanceof Date && Number.isFinite(value.getTime()) ? indiaToday(value) : calendarDay(value);
}
const isUndated = (date: ReviewDate) => date.state === 'unknown' || date.state === 'invalid' || date.state === 'future';
function dateGap(date: ReviewDate, interval: number): string | null {
    if (date.state === 'unknown') return 'Review date not recorded';
    if (date.state === 'invalid') return 'Recorded review date is invalid';
    if (date.state === 'future') return 'Recorded review date is in the future';
    if (date.state === 'overdue') return 'Editorial recheck interval exceeded (' + interval + ' days)';
    return null;
}

export function classifyFreshness(family: SourceFamily, raw: RawFreshnessRecord, now: Date): FreshnessRow {
    const id = String(raw._id);
    const gaps: string[] = [];
    const links = (Array.isArray(raw.sources) ? raw.sources : []).map(source => sourceLink(source.label, source.value));
    let date = reviewDate(raw.retrieval, family.interval, now);
    let overdue = date.state === 'overdue', undated = isUndated(date);
    let schedules: FeeFreshness[] | undefined;
    const context: string[] = raw.context ? [raw.context.slice(0, 200)] : [];

    if (family.key === 'fees') {
        schedules = (Array.isArray(raw.schedules) ? raw.schedules : []).slice(0, MAX_FEE_SCHEDULES).map(schedule => ({
            date: reviewDate(schedule.retrievedOn, family.interval, now),
            source: sourceLink('Recorded fee schedule', schedule.source),
            cycle: typeof schedule.cycle === 'string' && /^(?:19|20)\d{2}(?:-\d{2})?$/.test(schedule.cycle) ? schedule.cycle : undefined,
            historical: schedule.historical === true, hasFacts: schedule.hasFacts === true,
        }));
        if (!schedules.length) gaps.push('No source-linked fee schedule recorded');
        if (schedules.some(schedule => !schedule.source.href)) gaps.push('One or more schedule links missing or unsafe');
        if (schedules.some(schedule => !schedule.cycle || !schedule.hasFacts)) gaps.push('One or more schedules lack cycle or fee-fact structure');
        if (schedules.length && schedules.every(schedule => schedule.historical)) gaps.push('Only explicitly historical fee schedules in inspected rows');
        if ((raw.scheduleCount ?? 0) > schedules.length) gaps.push('More schedules exist than inspected; review source file separately');
        const missing = schedules.find(schedule => isUndated(schedule.date));
        const oldest = schedules.filter(schedule => schedule.date.ageDays !== undefined).sort((a, b) => (b.date.ageDays ?? 0) - (a.date.ageDays ?? 0))[0];
        date = missing?.date ?? oldest?.date ?? { state: 'unknown' };
        overdue = schedules.some(schedule => schedule.date.state === 'overdue');
        undated = !schedules.length || schedules.some(schedule => isUndated(schedule.date));
        if (undated) gaps.push('Schedule retrieval date missing, invalid or future');
        if (overdue) gaps.push('At least one schedule source is past the editorial recheck interval (' + family.interval + ' days)');
    } else {
        const gap = dateGap(date, family.interval);
        if (gap) gaps.push(gap);
        for (const link of links) if (!link.href) gaps.push(link.label + ' missing or unsafe');
        if (raw.notePresent !== true) gaps.push('Source note not recorded');
        if (family.key === 'programmes') {
            if (raw.sourceIdentityPresent !== true) gaps.push('Recorded programme source identity missing');
            if (raw.admissionKnown !== true) gaps.push('Admission state unknown');
            context.push(raw.admissionKnown ? raw.admissionOpen ? 'Marked open — verify issuer' : 'Marked closed — verify issuer' : 'Admission state unknown');
        }
        if (family.key === 'exam-dates') {
            const eventDay = recordedEventDay(raw.eventDate);
            if (!eventDay && raw.tentative !== true) gaps.push('No recorded event day on non-tentative row');
            context.push(eventDay ? 'Recorded event day: ' + eventDay : 'Event day not recorded');
            if (raw.tentative) context.push('Tentative');
        }
        if (family.key === 'scholarships') {
            const deadline = recordedEventDay(raw.deadline);
            if (!deadline) gaps.push('No recorded deadline — may be rolling or unknown');
            context.push(deadline ? 'Recorded deadline: ' + deadline : 'Deadline unknown');
        }
        if (family.key === 'lenders' && raw.sourceScope !== 'identity-only') gaps.push('Identity-only evidence scope not recorded');
    }
    return {
        id, title: raw.title || 'Untitled CMS record', href: family.editor + '/' + encodeURIComponent(id), status: raw.status || 'Unknown',
        context: context.join(' · '), date, links, gaps: [...new Set(gaps)], overdue, undated,
        ...(schedules ? { schedules, scheduleCount: raw.scheduleCount ?? schedules.length } : {}),
    };
}

export function filterFreshnessRows(rows: FreshnessRow[], filter: SourceFilter): FreshnessRow[] {
    return rows.filter(row => filter === 'all' || filter === 'review' && row.gaps.length > 0
        || filter === 'overdue' && row.overdue || filter === 'undated' && row.undated || filter === 'no-gaps' && row.gaps.length === 0)
        .sort((a, b) => Number(b.undated) - Number(a.undated) || Number(b.overdue) - Number(a.overdue)
            || Number(b.gaps.length > 0) - Number(a.gaps.length > 0) || (b.date.ageDays ?? -1) - (a.date.ageDays ?? -1) || a.id.localeCompare(b.id));
}
