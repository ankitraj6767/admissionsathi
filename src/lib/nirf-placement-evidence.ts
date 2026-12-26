import { matchesReviewedInstitutionIdentity, rankedSourceMarker } from './reviewed-institution-identity';
import { getGovernmentAgriculturePlacementFallback, type GovernmentAgriculturePlacementEvidence } from './government-agriculture-placement-evidence';
import { getGovernmentSpecialistPlacementFallback, type GovernmentSpecialistPlacementEvidence } from './government-specialist-placement-evidence';
import { getNongovernmentPlacementFallback, type NongovernmentPlacementEvidence } from './nongovernment-placement-evidence';
import evidence from '../../data/verified/nirf-2025-placement-evidence.json';
import supplemental from '../../data/verified/nirf-2025-placement-evidence-cohort2.json';
import cohort3 from '../../data/verified/nirf-2025-placement-evidence-cohort3.json';
import cohort4 from '../../data/verified/nirf-2025-placement-evidence-cohort4.json';
import cohort5 from '../../data/verified/nirf-2025-placement-evidence-cohort5.json';
import cohort6 from '../../data/verified/nirf-2025-placement-evidence-cohort6.json';

export type NirfPlacementEvidence = typeof evidence.institutions[number] | typeof supplemental.institutions[number] | typeof cohort3.institutions[number] | typeof cohort4.institutions[number] | typeof cohort5.institutions[number] | typeof cohort6.institutions[number];
const reviewedInstitutions: NirfPlacementEvidence[] = [...evidence.institutions, ...supplemental.institutions, ...cohort3.institutions, ...cohort4.institutions, ...cohort5.institutions, ...cohort6.institutions];
export type PlacementDisplayEvidence = NirfPlacementEvidence | NongovernmentPlacementEvidence | GovernmentSpecialistPlacementEvidence | GovernmentAgriculturePlacementEvidence;
export type NirfPlacementCohort = PlacementDisplayEvidence['cohorts'][number];

type PlacementFields = {
    highestPackage?: number | null;
    averagePackage?: number | null;
    medianPackage?: number | null;
    placementPercentage?: number | null;
    topRecruiters?: readonly string[] | null;
    summaryHtml?: string | null;
    year?: number | null;
};

type CollegeIdentity = {
    name: string;
    cityName?: string | null;
    stateName?: string | null;
    ownership?: string | null;
    status?: string;
    isDeleted?: boolean;
    contact?: { website?: string | null } | null;
    dataSourceNote?: string | null;
    placement?: PlacementFields | null;
};

const validMetric = (value?: number | null) => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/** Explicit zero is data, not absence. Any populated placement content takes precedence. */
export function hasPublishedPlacementData(placement?: PlacementFields | null): boolean {
    if (!placement) return false;
    return [placement.highestPackage, placement.averagePackage, placement.medianPackage, placement.placementPercentage]
        .some(validMetric)
        || Boolean(placement.summaryHtml?.trim())
        || Boolean(placement.topRecruiters?.some((name) => name.trim()));
}

function sameWebsite(a?: string | null, b?: string | null): boolean {
    if (!a || !b) return false;
    try {
        const x = new URL(a), y = new URL(b);
        return [x, y].every((u) => u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash)
            && x.hostname.replace(/^www\./, '') === y.hostname.replace(/^www\./, '')
            && x.pathname.replace(/\/$/, '') === y.pathname.replace(/\/$/, '')
            && x.search === y.search;
    } catch {
        return false;
    }
}

/** Fail closed: don't join by slug, substring, ranking alone or a name alias. */
export function getNirfPlacementFallback(college: CollegeIdentity): PlacementDisplayEvidence | null {
    if (hasPublishedPlacementData(college.placement) || college.status !== 'published' || college.isDeleted !== false) return null;
    const candidates = reviewedInstitutions.filter((institution) => {
        if (institution.sourceId==='IR-D-C-45654' && college.name!==institution.institutionName) {
            return matchesReviewedInstitutionIdentity(college,{sourceId:institution.sourceId,name:institution.institutionName,city:institution.city,state:institution.state,website:institution.officialWebsite,ownership:'Private'},rankedSourceMarker(institution.sourceId,institution.rankingSource));
        }
        if (college.name !== institution.institutionName || college.cityName !== institution.city
            || college.stateName !== institution.state || !sameWebsite(college.contact?.website, institution.officialWebsite)
            || typeof college.dataSourceNote !== 'string') return false;
        const profileNote = college.dataSourceNote;
        if (/demonstration data|demo data|illustrative samples?|synthetic data/i.test(profileNote)) return false;
        return [': ', ', '].some((delimiter) => {
            const marker = '(' + institution.sourceId + ')' + delimiter + institution.rankingSource;
            const index = profileNote.indexOf(marker);
            return index >= 0 && /^(?:$|\s|[.;](?:\s|$))/.test(profileNote.slice(index + marker.length));
        });
    });
    return candidates.length === 1 ? candidates[0] : candidates.length === 0 ? (getNongovernmentPlacementFallback(college) ?? getGovernmentSpecialistPlacementFallback(college) ?? getGovernmentAgriculturePlacementFallback(college)) : null;
}

export const placementEvidenceReviewedOn = evidence.retrievedOn;
const latestSourceIds = new Set([...cohort5.institutions, ...cohort6.institutions].map(row => row.sourceId));
export function placementEvidenceReviewedDate(row: PlacementDisplayEvidence): string {
    return latestSourceIds.has(row.sourceId) ? cohort5.retrievedOn : placementEvidenceReviewedOn;
}
const countFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const currencyFormat = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export function formatPlacementCount(value: number): string {
    return countFormat.format(value);
}
export function formatNirfMedian(cohort: NirfPlacementCohort): string {
    if (cohort.medianStatus === 'reported' && cohort.medianAnnualSalaryInr !== null) return currencyFormat.format(cohort.medianAnnualSalaryInr) + ' / year';
    if (cohort.medianStatus === 'not-applicable-zero-placed') return 'Not applicable (zero placed)';
    if (cohort.medianStatus === 'withheld-source-discrepancy') return 'Withheld: source discrepancy';
    if (cohort.medianStatus === 'withheld-period-not-stated') return 'Withheld: salary period not stated';
    return 'Not reported';
}
export function formatNirfPlacementShare(cohort: NirfPlacementCohort): string {
    return cohort.placementSharePercent === null ? 'Not applicable' : countFormat.format(cohort.placementSharePercent) + '%';
}
