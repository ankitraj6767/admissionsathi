import { describe, expect, it, vi } from 'vitest';

// A future source cohort accidentally reuses a different family's notice ID.
// Exact source dates remain in the public manifest, but neither can safely
// share a stable calendar UID.
vi.mock('@/lib/rank-neutral-admission-notices', async load => {
    const actual = await load<typeof import('@/lib/rank-neutral-admission-notices')>();
    const { default: manifest } = await import('../../../data/verified/institution-admission-notices-2027.json');
    const duplicate = manifest.rows.find(row => row.id === 'bits-bpharm-first-degree')!;
    return { ...actual, rankNeutralAdmissionNotices: [...actual.rankNeutralAdmissionNotices, duplicate], rankNeutralAdmissionNoticesReviewedOn: '2026-12-27' };
});
import { institutionAdmissionNotices, institutionAdmissionNoticesReviewedOn } from '@/lib/institution-admission-notices';
import { readinessCalendarChoicesForNotice } from '@/lib/readiness-notice-calendar';

describe('ambiguity across public notice source identities', () => {
    it('does not issue calendar keys for an ID reused across independently reviewed sources', () => {
        const ambiguous = institutionAdmissionNotices.find(row => row.id === 'bits-bpharm-first-degree')!;
        const independent = institutionAdmissionNotices.find(row => row.id === 'nlud-llm-counselling')!;
        expect(readinessCalendarChoicesForNotice(ambiguous, institutionAdmissionNoticesReviewedOn)).toEqual([]);
        expect(readinessCalendarChoicesForNotice(independent, institutionAdmissionNoticesReviewedOn).length).toBeGreaterThan(0);
    });
});
