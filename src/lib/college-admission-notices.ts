import 'server-only';
import { institutionAdmissionNotices, institutionAdmissionNoticesReviewedOn, type InstitutionAdmissionNotice } from '@/lib/institution-admission-notices';
import { formatInstitutionAdmissionTiming, INSTITUTION_NOTICE_CERTAINTY } from '@/lib/institution-admission-notice-filter';
import { rankNeutralAdmissionNotices, rankNeutralAdmissionNoticesReviewedOn, formatRankNeutralAdmissionTiming, rankNeutralTimingLabel, type RankNeutralAdmissionNotice } from '@/lib/rank-neutral-admission-notices';
import { matchReviewedProgrammeInstitution } from '@/lib/programme-reference-fallback';
import ranked1 from '../../data/verified/nirf-2025-cohort.json';
import ranked2 from '../../data/verified/nirf-2025-cohort-2.json';
import ranked3 from '../../data/verified/nirf-2025-cohort-3.json';
import ranked4 from '../../data/verified/nirf-2025-cohort-4.json';
import regionalIdentities1 from '../../data/verified/official-institution-identities-1.json';
import regionalIdentities2 from '../../data/verified/official-institution-identities-2.json';
import regionalIdentities4 from '../../data/verified/official-institution-identities-4.json';
import regionalIdentities5 from '../../data/verified/official-institution-identities-5.json';
import regionalIdentities3 from '../../data/verified/official-institution-identities-3.json';

import { nongovernmentAdmissionNotices, nongovernmentAdmissionNoticesReviewedOn } from '@/lib/nongovernment-admission-notices';
import nongovernmentIdentities from '../../data/verified/official-nongovernment-institution-identities-1.json';

type CollegeIdentity = Parameters<typeof matchReviewedProgrammeInstitution>[0] & { ownership?: string | null };

function exactWebsite(actual: string | null | undefined, expected: string): boolean {
    if (!actual) return false;
    try {
        const a = new URL(actual), b = new URL(expected);
        return [a, b].every(url => url.protocol === 'https:' && !url.username && !url.password && !url.port && !url.hash)
            && a.hostname.replace(/^www\./, '') === b.hostname.replace(/^www\./, '')
            && a.pathname.replace(/\/$/, '') === b.pathname.replace(/\/$/, '') && a.search === b.search;
    } catch { return false; }
}

/** Reuse the already-reviewed notice catalogue, not a programme join: some
 * issuer notices cover multiple tracks and have no separately staged programme
 * reference. A matched identity never implies a stored/active programme. */
function matchIssuerNoticeIdentity(college: CollegeIdentity, identities: readonly { sourceId: string; name: string; city: string; state: string; ownership: string; website: string; governmentSource: string; locationSource: string }[]) {
    if (!college._id || college.status !== 'published' || college.isDeleted !== false) return null;
    const matches = identities.filter(row =>
        college.ownership === row.ownership && college.name === row.name
        && college.cityName === row.city && college.stateName === row.state
        && exactWebsite(college.contact?.website, row.website)
        && college.dataSourceNote === `Official institution identity (${row.sourceId}): ${row.governmentSource}. Campus: ${row.locationSource}. Rank and other metrics not verified.`,
    );
    return matches.length === 1 ? matches[0]! : null;
}

export type MatchedCollegeAdmissionNotice =
    | { family: 'institution'; notice: InstitutionAdmissionNotice; reviewedOn: string }
    | { family: 'regional' | 'nongovernment'; notice: RankNeutralAdmissionNotice; reviewedOn: string };

/** Shared exact raw-source boundary for public admissions and the authenticated
 * saved readiness board. No separate programme relation prerequisite for a
 * reviewed issuer notice. These are historical/source records, not DB status. */
export function matchedCollegeAdmissionNoticeSources(college: CollegeIdentity): MatchedCollegeAdmissionNotice[] {
    const programmeIdentity = matchReviewedProgrammeInstitution(college);
    const ranked = programmeIdentity ? [...ranked1.institutions, ...ranked2.institutions, ...ranked3.institutions, ...ranked4.institutions]
        .filter(row => row.sourceId === programmeIdentity.sourceId) : [];
    const reviewed = ranked.length === 1 && ranked[0]!.ownership === college.ownership ? programmeIdentity : null;
    const regional = matchIssuerNoticeIdentity(college, [...regionalIdentities1.institutions, ...regionalIdentities2.institutions,...regionalIdentities3.institutions,...regionalIdentities4.institutions,...regionalIdentities5.institutions]);
    const nongovernment = matchIssuerNoticeIdentity(college, nongovernmentIdentities.institutions);
    const result: MatchedCollegeAdmissionNotice[] = [];
    const rankedDate = institutionAdmissionNoticesReviewedOn;
    const regionalDate = rankNeutralAdmissionNoticesReviewedOn;
    const privateDate = nongovernmentAdmissionNoticesReviewedOn;
    if (reviewed && rankedDate) result.push(...institutionAdmissionNotices
        .filter(row => row.sourceId === reviewed.sourceId && row.institutionName === reviewed.institutionName && row.city === reviewed.city && row.state === reviewed.state)
        .map(notice => ({ family: 'institution' as const, notice, reviewedOn: rankedDate })));
    if (regional && regionalDate) result.push(...rankNeutralAdmissionNotices
        .filter(row => row.sourceId === regional.sourceId && row.institutionName === regional.name && row.city === regional.city && row.state === regional.state)
        .map(notice => ({ family: 'regional' as const, notice, reviewedOn: regionalDate })));
    if (nongovernment && privateDate) result.push(...nongovernmentAdmissionNotices
        .filter(row => row.sourceId === nongovernment.sourceId && row.institutionName === nongovernment.name
            && row.city === nongovernment.city && row.state === nongovernment.state && row.ownership === nongovernment.ownership)
        .map(notice => ({ family: 'nongovernment' as const, notice, reviewedOn: privateDate })));
    return result;
}

export function collegeAdmissionNotices(college: CollegeIdentity) {
    return matchedCollegeAdmissionNoticeSources(college).map(source => {
        if (source.family === 'institution') {
            const row = source.notice;
            return {
                id: row.id, title: row.programmes.join(' · '), cycle: row.cycle, scope: row.kind,
                summary: row.summary, limitation: row.limitation, sourceUrl: row.sourceUrl,
                reviewedOn: source.reviewedOn, noticeDate: row.noticeDate,
                milestones: row.milestones.map(milestone => ({ label: milestone.label, timing: formatInstitutionAdmissionTiming(milestone.timing), certainty: INSTITUTION_NOTICE_CERTAINTY[milestone.certainty] })),
            };
        }
        const row = source.notice;
        return {
            id: row.id, title: row.programme, cycle: row.cycle, scope: row.campusScope,
            summary: row.summary, limitation: row.limitation, sourceUrl: row.sourceUrl,
            reviewedOn: source.reviewedOn, noticeDate: row.noticeDate,
            milestones: row.milestones.map(milestone => ({ label: milestone.label, timing: formatRankNeutralAdmissionTiming(milestone.timing), certainty: rankNeutralTimingLabel(milestone, source.reviewedOn) })),
        };
    });
}
export type CollegeAdmissionNotice = ReturnType<typeof collegeAdmissionNotices>[number];
