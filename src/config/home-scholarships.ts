import { SCHOLARSHIP_SEEDS } from '../db/seeds/data/finance.data';
import { AICTE_2026_NSP, verifiedAicteDemoScholarship } from './aicte-scholarships-2026';

type ScholarshipIdentity = { slug: string; name: string; provider: string };
type HomeScholarship = ScholarshipIdentity & { applicationDeadline?: Date | string | null; applicationUrl?: string; detailsHtml?: string; description?: string };

const DAY_MS = 86_400_000;
const INDIA_OFFSET_MS = 330 * 60_000;
const demoIdentities = SCHOLARSHIP_SEEDS.map(({ slug, name, provider }) => ({ slug, name, provider }));
const identityKey = ({ slug, name, provider }: ScholarshipIdentity) => JSON.stringify([slug, name, provider]);
const demoKeys = new Set(demoIdentities.map(identityKey));
const verifiedDemoIdentities = demoIdentities.filter(verifiedAicteDemoScholarship);
const verifiedCleanedIdentities = verifiedDemoIdentities.map(({slug,name})=>({
    slug,name,provider:'AICTE',applicationUrl:AICTE_2026_NSP.calendarUrl,
    detailsHtml:'<p>Check the National Scholarship Portal for current academic-year guidelines, eligibility, benefit amount and dates.</p>',
    description:name+'. Official scheme information is available on the National Scholarship Portal.',
}));

// Deadline fields are calendar dates in India, not instants at which a scheme closes.
function indiaDay(value: Date | string): number {
    const timestamp = typeof value === 'string' ? Date.parse(value) : value.getTime();
    return Math.floor((timestamp + INDIA_OFFSET_MS) / DAY_MS);
}

export function homeScholarshipDaysLeft(value: Date | string | null | undefined, now: Date): number | null {
    if (!value) return null;
    const days = indiaDay(value) - indiaDay(now);
    return Number.isFinite(days) && days >= 0 ? days : null;
}

function verifiedWindow(now: Date): boolean {
    return indiaDay(now) >= indiaDay(AICTE_2026_NSP.openingDate)
        && homeScholarshipDaysLeft(AICTE_2026_NSP.studentDeadlineDate, now) !== null;
}

export function isHomeScholarshipEligible(row: HomeScholarship, now: Date): boolean {
    if (verifiedAicteDemoScholarship(row)) return verifiedWindow(now);
    return !demoKeys.has(identityKey(row)) && homeScholarshipDaysLeft(row.applicationDeadline, now) !== null;
}

export function selectHomeScholarships<T extends HomeScholarship>(rows: (T | null)[], limit: number, now: Date): T[] {
    return rows.filter((row): row is T => row !== null && isHomeScholarshipEligible(row, now)).slice(0, limit);
}

/** The automatic path must discard ineligible documents before Mongo applies its limit. */
export function homeScholarshipEligibilityFilter(now: Date) {
    const startOfTodayInIndia = new Date(indiaDay(now) * DAY_MS - INDIA_OFFSET_MS);
    return {
        $or: [
            { applicationDeadline: { $gte: startOfTodayInIndia }, $nor: demoIdentities },
            ...(verifiedWindow(now) ? [...verifiedDemoIdentities,...verifiedCleanedIdentities] : []),
        ],
    };
}
