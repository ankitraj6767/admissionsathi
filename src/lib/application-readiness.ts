import type { RankNeutralAdmissionMilestone } from '@/lib/rank-neutral-admission-notices';
import type { InstitutionAdmissionMilestone } from '@/lib/institution-admission-notices';

export const READINESS_PAGE_SIZE = 20;
export const READINESS_MAX_PAGE = 100;
export function readinessPage(value: unknown): number {
    if (typeof value !== 'string' || !/^\d{1,3}$/.test(value)) return 1;
    return Math.max(1, Math.min(READINESS_MAX_PAGE, Number(value)));
}

/** Date-only comparisons explicitly use the current Indian calendar day.
 * Never invent a time zone or convert an unspecified issuer clock time. */
export function indianCalendarDay(now: Date): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
    const get = (kind: string) => parts.find(part => part.type === kind)?.value ?? '';
    return `${get('year')}-${get('month')}-${get('day')}`;
}
export type MilestonePeriod = 'past' | 'current-day' | 'future' | 'undated';
export function readinessMilestonePeriod(timing: InstitutionAdmissionMilestone['timing'] | RankNeutralAdmissionMilestone['timing'], today: string): MilestonePeriod {
    if (timing.precision === 'approximate' || timing.precision === 'month') return 'undated';
    const start = timing.precision === 'day-range' ? timing.startDate : timing.date;
    const end = timing.precision === 'day-range' ? timing.endDate : timing.date;
    if (end < today) return 'past';
    if (start > today) return 'future';
    return 'current-day';
}
export const MILESTONE_PERIOD_LABEL: Record<MilestonePeriod, string> = {
    past: 'Past stated date',
    'current-day': 'Today / within stated date range',
    future: 'Future stated date',
    undated: 'No exact date stated',
};
export function readinessCollegeSlug(value: unknown): string | null {
    return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,159}$/.test(value) ? value : null;
}
