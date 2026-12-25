import 'server-only';
import { institutionAdmissionNotices, institutionAdmissionNoticesReviewedOn } from '@/lib/institution-admission-notices';
import { formatInstitutionAdmissionTiming, INSTITUTION_NOTICE_CERTAINTY } from '@/lib/institution-admission-notice-filter';
import { rankNeutralAdmissionNotices, rankNeutralAdmissionNoticesReviewedOn, formatRankNeutralAdmissionTiming, rankNeutralTimingLabel } from '@/lib/rank-neutral-admission-notices';
import { matchReviewedProgrammeInstitution } from '@/lib/programme-reference-fallback';
import { matchReviewedRankNeutralProgrammeInstitution } from '@/lib/rank-neutral-programme-references';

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
function matchNongovernmentNoticeIdentity(college: CollegeIdentity) {
    if (!college._id || college.status !== 'published' || college.isDeleted !== false) return null;
    const matches = nongovernmentIdentities.institutions.filter(row =>
        college.ownership === row.ownership && college.name === row.name
        && college.cityName === row.city && college.stateName === row.state
        && exactWebsite(college.contact?.website, row.website)
        && college.dataSourceNote === `Official institution identity (${row.sourceId}): ${row.governmentSource}. Campus: ${row.locationSource}. Rank and other metrics not verified.`,
    );
    return matches.length === 1 ? matches[0]! : null;
}

export function collegeAdmissionNotices(college: CollegeIdentity) {
    const reviewed = matchReviewedProgrammeInstitution(college);
    const regional = matchReviewedRankNeutralProgrammeInstitution(college);
    const nongovernment = matchNongovernmentNoticeIdentity(college);
    return [
        ...(reviewed && institutionAdmissionNoticesReviewedOn ? institutionAdmissionNotices
            .filter(row => row.sourceId === reviewed.sourceId && row.institutionName === reviewed.institutionName && row.city === reviewed.city && row.state === reviewed.state)
            .map(row => ({
                id: row.id, title: row.programmes.join(' · '), cycle: row.cycle, scope: row.kind,
                summary: row.summary, limitation: row.limitation, sourceUrl: row.sourceUrl,
                reviewedOn: institutionAdmissionNoticesReviewedOn, noticeDate: row.noticeDate,
                milestones: row.milestones.map(milestone => ({ label: milestone.label, timing: formatInstitutionAdmissionTiming(milestone.timing), certainty: INSTITUTION_NOTICE_CERTAINTY[milestone.certainty] })),
            })) : []),
        ...(regional && rankNeutralAdmissionNoticesReviewedOn ? rankNeutralAdmissionNotices
            .filter(row => row.sourceId === regional.sourceId && row.institutionName === regional.institutionName && row.city === regional.city && row.state === regional.state)
            .map(row => ({
                id: row.id, title: row.programme, cycle: row.cycle, scope: row.campusScope,
                summary: row.summary, limitation: row.limitation, sourceUrl: row.sourceUrl,
                reviewedOn: rankNeutralAdmissionNoticesReviewedOn, noticeDate: row.noticeDate,
                milestones: row.milestones.map(milestone => ({ label: milestone.label, timing: formatRankNeutralAdmissionTiming(milestone.timing), certainty: rankNeutralTimingLabel(milestone, rankNeutralAdmissionNoticesReviewedOn) })),
            })) : []),
        ...(nongovernment && nongovernmentAdmissionNoticesReviewedOn ? nongovernmentAdmissionNotices
            .filter(row => row.sourceId === nongovernment.sourceId && row.institutionName === nongovernment.name
                && row.city === nongovernment.city && row.state === nongovernment.state && row.ownership === nongovernment.ownership)
            .map(row => ({
                id: row.id, title: row.programme, cycle: row.cycle, scope: row.campusScope,
                summary: row.summary, limitation: row.limitation, sourceUrl: row.sourceUrl,
                reviewedOn: nongovernmentAdmissionNoticesReviewedOn, noticeDate: row.noticeDate,
                milestones: row.milestones.map(milestone => ({ label: milestone.label, timing: formatRankNeutralAdmissionTiming(milestone.timing), certainty: rankNeutralTimingLabel(milestone, nongovernmentAdmissionNoticesReviewedOn) })),
            })) : []),
    ];
}
export type CollegeAdmissionNotice = ReturnType<typeof collegeAdmissionNotices>[number];
