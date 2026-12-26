import { matchesReviewedInstitutionIdentity, rankedSourceMarker } from './reviewed-institution-identity';
import { getNongovernmentCampusFacility, type NongovernmentCampusFacilityEvidence } from './nongovernment-campus-facilities';
import evidence from '../../data/verified/campus-facilities-evidence.json';
import rankNeutral from '../../data/verified/rank-neutral-campus-facilities-1.json';
import rankNeutral2 from '../../data/verified/rank-neutral-campus-facilities-2.json';
import rankNeutral3 from '../../data/verified/rank-neutral-campus-facilities-3.json';
import rankNeutral4 from '../../data/verified/rank-neutral-campus-facilities-4.json';
import identities5 from '../../data/verified/official-institution-identities-5.json';
import identities4 from '../../data/verified/official-institution-identities-4.json';
import identities1 from '../../data/verified/official-institution-identities-1.json';
import identities2 from '../../data/verified/official-institution-identities-2.json';
import identities3 from '../../data/verified/official-institution-identities-3.json';

export type CampusFacilityItem = typeof evidence.institutions[number]['items'][number];
type RankedCampusFacilityEvidence = typeof evidence.institutions[number];
export type RankNeutralCampusFacilityEvidence = typeof rankNeutral.institutions[number];
export type CampusFacilityEvidence = RankedCampusFacilityEvidence | RankNeutralCampusFacilityEvidence | NongovernmentCampusFacilityEvidence;
const rankNeutralCatalogue = [...identities1.institutions, ...identities2.institutions];
const allRankNeutralCatalogue = [...rankNeutralCatalogue, ...identities3.institutions, ...identities4.institutions, ...identities5.institutions];
const permittedKinds = new Set(['library', 'residence', 'sports', 'health', 'accessibility', 'support', 'learning']);

function institutionSource(raw: string, base: string): boolean {
    try {
        const u = new URL(raw), domain = new URL(base).hostname.replace(/^www\./, '');
        return u.protocol === 'https:' && !u.username && !u.password && !u.port
            && (u.hostname === domain || u.hostname.endsWith('.' + domain));
    } catch { return false; }
}

/** Keep the ranked evidence contract intact; rank-neutral data must have an exact
 * reviewed government identity and issuer-source descriptions, never a rank. */
function validateRankNeutralSnapshot(input: unknown, snapshot: typeof rankNeutral,
    catalogue: typeof rankNeutralCatalogue, expectedInstitutions: number, expectedItems: number, priorIds: ReadonlySet<string> = new Set()): readonly RankNeutralCampusFacilityEvidence[] {
    if (JSON.stringify(input) !== JSON.stringify(snapshot)) throw new Error('Unreviewed campus evidence snapshot');
    const seen = new Set<string>();
    for (const row of snapshot.institutions) {
        const ids = catalogue.filter(i => i.sourceId === row.sourceId);
        if (ids.length !== 1 || seen.has(row.sourceId) || priorIds.has(row.sourceId)) throw new Error('Duplicate or missing identity');
        const id = ids[0]!;
        if (row.institutionName !== id.name || row.city !== id.city || row.state !== id.state
            || row.officialWebsite !== id.website || !row.campusScope.trim()
            || !row.items.length) throw new Error('Campus identity mismatch');
        seen.add(row.sourceId);
        const items = new Set<string>();
        for (const item of row.items) {
            const key = item.kind + ':' + item.title;
            if (!permittedKinds.has(item.kind) || items.has(key) || !item.title.trim() || !item.detail.trim()
                || item.reviewedOn !== snapshot.reviewedOn || !institutionSource(item.sourceUrl, id.website))
                throw new Error('Unreviewed facility source');
            items.add(key);
        }
    }
    if (seen.size !== expectedInstitutions || snapshot.institutions.flatMap(i => i.items).length !== expectedItems)
        throw new Error('Incomplete campus evidence');
    return snapshot.institutions;
}
export function validateRankNeutralCampusFacilities(input: unknown): readonly RankNeutralCampusFacilityEvidence[] {
    return validateRankNeutralSnapshot(input, rankNeutral, rankNeutralCatalogue, 15, 44);
}
export function validateRankNeutralCampusFacilitiesCohort2(input: unknown): readonly RankNeutralCampusFacilityEvidence[] {
    return validateRankNeutralSnapshot(input, rankNeutral2, identities3.institutions, 12, 24, new Set(rankNeutral.institutions.map(r=>r.sourceId)));
}
export function validateRankNeutralCampusFacilitiesCohort3(input: unknown): readonly RankNeutralCampusFacilityEvidence[] {
    return validateRankNeutralSnapshot(input, rankNeutral3, identities4.institutions, 13, 23, new Set([...rankNeutral.institutions,...rankNeutral2.institutions].map(r=>r.sourceId)));
}
export function validateRankNeutralCampusFacilitiesCohort4(input: unknown): readonly RankNeutralCampusFacilityEvidence[] {
    return validateRankNeutralSnapshot(input, rankNeutral4, identities5.institutions, 15, 26, new Set([...rankNeutral.institutions,...rankNeutral2.institutions,...rankNeutral3.institutions].map(r=>r.sourceId)));
}
let reviewedRankNeutral4: readonly RankNeutralCampusFacilityEvidence[] = [];
try { reviewedRankNeutral4 = validateRankNeutralCampusFacilitiesCohort4(rankNeutral4); } catch { /* fail closed */ }
let reviewedRankNeutral3: readonly RankNeutralCampusFacilityEvidence[] = [];
try { reviewedRankNeutral3 = validateRankNeutralCampusFacilitiesCohort3(rankNeutral3); } catch { /* fail closed */ }
let reviewedRankNeutral: readonly RankNeutralCampusFacilityEvidence[] = [];
let reviewedRankNeutral2: readonly RankNeutralCampusFacilityEvidence[] = [];
try { reviewedRankNeutral = validateRankNeutralCampusFacilities(rankNeutral); } catch { /* fail closed */ }
try { reviewedRankNeutral2 = validateRankNeutralCampusFacilitiesCohort2(rankNeutral2); } catch { /* fail closed */ }

function getRankNeutralCampusFacility(college: CollegeIdentity): RankNeutralCampusFacilityEvidence | null {
    const matches = [...reviewedRankNeutral, ...reviewedRankNeutral2, ...reviewedRankNeutral3, ...reviewedRankNeutral4].filter(row => {
        if (college.name !== row.institutionName || college.cityName !== row.city || college.stateName !== row.state
            || !sameWebsite(college.contact?.website, row.officialWebsite)) return false;
        if ((reviewedRankNeutral3.includes(row) || reviewedRankNeutral4.includes(row)) && college.ownership !== 'Government') return false;
        const ids = allRankNeutralCatalogue.filter(i => i.sourceId === row.sourceId);
        return ids.length === 1 && college.dataSourceNote === 'Official institution identity (' + row.sourceId + '): '
            + ids[0]!.governmentSource + '. Campus: ' + ids[0]!.locationSource + '. Rank and other metrics not verified.';
    });
    return matches.length === 1 ? matches[0]! : null;
}
type CollegeIdentity = {
    name: string;
    cityName?: string | null;
    stateName?: string | null;
    ownership?: string | null;
    status?: string;
    isDeleted?: boolean;
    contact?: { website?: string | null } | null;
    dataSourceNote?: string | null;
    facilities?: readonly string[] | null;
    hostelAvailable?: boolean | null;
    hostelFeeRange?: { min?: number | null; max?: number | null } | null;
};
export function hasAdminFacilities(college: CollegeIdentity): boolean {
    return Boolean(college.facilities?.some((facility) => typeof facility === 'string' && Boolean(facility.trim())));
}
function sameWebsite(a?: string | null, b?: string | null): boolean {
    if (!a || !b) return false;
    try {
        const x = new URL(a), y = new URL(b);
        return [x, y].every((u) => u.protocol === 'https:' && !u.username && !u.password && !u.port && !u.hash)
            && x.hostname.replace(/^www\./, '') === y.hostname.replace(/^www\./, '')
            && x.pathname.replace(/\/$/, '') === y.pathname.replace(/\/$/, '')
            && x.search === y.search;
    } catch { return false; }
}
/** Exact publication and college identity only, never a slug/title or ranking-number join. */
export function getCampusFacilityFallback(college: CollegeIdentity): CampusFacilityEvidence | null {
    if (hasAdminFacilities(college) || college.status !== 'published' || college.isDeleted !== false) return null;
    const note = college.dataSourceNote;
    if (typeof note !== 'string') return null;
    // Demo and synthetic rows must never acquire a verified identity badge through matching.
    if (/demonstration data|demo data|illustrative samples?|synthetic data/i.test(note)) return null;
    const candidates = evidence.institutions.filter((r) => {
        if (r.sourceId==='IR-D-C-45654'&&college.name!==r.institutionName) {
            return matchesReviewedInstitutionIdentity(college,{sourceId:r.sourceId,name:r.institutionName,city:r.city,state:r.state,website:r.officialWebsite,ownership:'Private'},rankedSourceMarker(r.sourceId,r.rankingSource));
        }
        if (college.name !== r.institutionName || college.cityName !== r.city || college.stateName !== r.state
            || !sameWebsite(college.contact?.website, r.officialWebsite)) return false;
        return [': ', ', '].some((separator) => {
            const marker = '(' + r.sourceId + ')' + separator + r.rankingSource;
            const index = note.indexOf(marker);
            return index >= 0 && /^(?:$|\s|[.;](?:\s|$))/.test(note.slice(index + marker.length));
        });
    });
    if (candidates.length > 1) return null;
    const r = candidates[0] ?? getRankNeutralCampusFacility(college) ?? getNongovernmentCampusFacility(college);
    if (!r) return null;
    // Independent residence evidence is descriptive, not availability. Defer when admin supplied positive hostel data
    // or any numeric fee (explicit zero is meaningful). The legacy false default cannot establish absence.
    const hasHostelData = college.hostelAvailable === true || [college.hostelFeeRange?.min, college.hostelFeeRange?.max]
        .some((amount) => typeof amount === 'number' && Number.isFinite(amount) && amount >= 0);
    return hasHostelData ? {...r, items: r.items.filter((i) => i.kind !== 'residence')} : r;
}
export const campusFacilityEvidenceReviewedOn = evidence.reviewedOn;
