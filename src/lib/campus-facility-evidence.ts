import evidence from '../../data/verified/campus-facilities-evidence.json';

export type CampusFacilityItem = typeof evidence.institutions[number]['items'][number];
export type CampusFacilityEvidence = typeof evidence.institutions[number];
type CollegeIdentity = {
    name: string;
    cityName?: string | null;
    stateName?: string | null;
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
        if (college.name !== r.institutionName || college.cityName !== r.city || college.stateName !== r.state
            || !sameWebsite(college.contact?.website, r.officialWebsite)) return false;
        return [': ', ', '].some((separator) => {
            const marker = '(' + r.sourceId + ')' + separator + r.rankingSource;
            const index = note.indexOf(marker);
            return index >= 0 && /^(?:$|\s|[.;](?:\s|$))/.test(note.slice(index + marker.length));
        });
    });
    if (candidates.length !== 1) return null;
    const r = candidates[0];
    // Independent residence evidence is descriptive, not availability. Defer when admin supplied positive hostel data
    // or any numeric fee (explicit zero is meaningful). The legacy false default cannot establish absence.
    const hasHostelData = college.hostelAvailable === true || [college.hostelFeeRange?.min, college.hostelFeeRange?.max]
        .some((amount) => typeof amount === 'number' && Number.isFinite(amount) && amount >= 0);
    return hasHostelData ? {...r, items: r.items.filter((i) => i.kind !== 'residence')} : r;
}
export const campusFacilityEvidenceReviewedOn = evidence.reviewedOn;
