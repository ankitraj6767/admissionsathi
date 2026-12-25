import { indianCalendarDay, parseAdmissionDate } from '@/lib/admission-calendar';

export const FINDER_LEVELS = ['Undergraduate', 'Postgraduate', 'Diploma', 'Integrated'] as const;
export type FinderLevel = (typeof FINDER_LEVELS)[number];
export const FINDER_FOCI = [
    { id: 'girls', label: 'Specifically for girl students' },
    { id: 'pwd', label: 'Disability-focused schemes' },
    { id: 'obc-ebc-dnt', label: 'OBC / EBC / DNT' },
    { id: 'sc', label: 'Scheduled Caste (SC)' },
    { id: 'st', label: 'Scheduled Tribe (ST)' },
    { id: 'special-circumstances', label: 'Specified family circumstances' },
] as const;
export type FinderFocus = (typeof FINDER_FOCI)[number]['id'];
export type FinderRegion = 'north-east';
export type FinderWindow = 'within' | 'upcoming' | 'past';
export interface ReviewedScholarship {
    slug: string;
    name: string;
    provider: string;
    targetLevels: FinderLevel[];
    foci: FinderFocus[];
    region?: FinderRegion;
    tracks: string[];
    eligibility: string[];
    benefits: string[];
    amountNote: string;
    opening: string;
    deadline: string;
    deadlineContext?: string;
    sources: string[];
    calendarSource: string;
    /** These are explicit manifest gaps, never inferred from applicant details. */
    guidelineGap?: string;
}
export interface ScholarshipFinderData {
    academicYear: '2026-27';
    reviewedOn: string;
    applicationPortal: string;
    schemes: ReviewedScholarship[];
}
export interface FinderFilters {
    stage: 'all' | FinderLevel;
    focus: 'all' | FinderFocus;
    region: 'all' | FinderRegion;
    window: 'all' | FinderWindow;
}
export const DEFAULT_FINDER_FILTERS: FinderFilters = { stage: 'all', focus: 'all', region: 'all', window: 'all' };

/** Date-only comparison in Indian calendar days, not an assertion about an
 * exact opening/closing time or a live portal's availability. */
export function finderWindowStatus(scheme: Pick<ReviewedScholarship, 'opening' | 'deadline'>, now: number): FinderWindow | 'unknown' {
    const today = indianCalendarDay(now);
    const start = parseAdmissionDate(scheme.opening);
    const end = parseAdmissionDate(scheme.deadline);
    if (!today || start?.precision !== 'date' || end?.precision !== 'date' || start.day > end.day) return 'unknown';
    if (today < start.day) return 'upcoming';
    if (today > end.day) return 'past';
    return 'within';
}

export const FINDER_WINDOW_LABELS: Record<FinderWindow | 'unknown', string> = {
    within: 'Within listed dates',
    upcoming: 'Before listed opening',
    past: 'Past listed closing date',
    unknown: 'Window not established',
};

/** Only matches documented programme/scheme features for browsing. No eligibility
 * result, ranking, score or sensitive applicant data is calculated. */
export function filterReviewedScholarships(schemes: readonly ReviewedScholarship[], filters: FinderFilters, now: number): ReviewedScholarship[] {
    return schemes.filter(scheme => (
        (filters.stage === 'all' || scheme.targetLevels.includes(filters.stage))
        && (filters.focus === 'all' || scheme.foci.includes(filters.focus))
        && (filters.region === 'all' || scheme.region === filters.region)
        && (filters.window === 'all' || finderWindowStatus(scheme, now) === filters.window)
    )).sort((a, b) => a.deadline.localeCompare(b.deadline) || a.name.localeCompare(b.name));
}

/** Allow only reviewed official government source locations. No arbitrary
 * redirect links or user-provided URLs are rendered. */
export function reviewedScholarshipGuidelineUrl(raw: unknown): string | null {
    if (typeof raw !== 'string' || raw.length > 1500) return null;
    try {
        const url = new URL(raw);
        if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
        const path = decodeURIComponent(url.pathname);
        if (path.includes('..') || path.includes('\\')) return null;
        if (url.hostname === 'scholarships.gov.in' && path.startsWith('/public/schemeGuidelines/') && /\.pdf$/i.test(path)) return url.href;
        if (url.hostname === 'socialjustice.gov.in' && path === '/schemes/27') return url.href;
        if (url.hostname === 'tribal.nic.in' && path.startsWith('/uploads/2026/') && /\.pdf$/i.test(path)) return url.href;
    } catch { /* reject malformed source */ }
    return null;
}
