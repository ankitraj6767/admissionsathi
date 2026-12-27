import 'server-only';
import { createHash } from 'node:crypto';
import { matchesReviewedInstitutionIdentity, rankedSourceMarker } from './reviewed-institution-identity';
import raw from '../../data/verified/university-hyderabad-programme-review-2026-27.json';
import cohort from '../../data/verified/nirf-2025-cohort-4.json';
import registryBridge from '../../data/verified/university-hyderabad-ugc-source-crosswalk.json';
import type { UgcRegistryRecord } from './ugc-registry-data';

const digest = 'ad1db4f477fa9b27f4c3fac2cf3ddc17ad68f20414443eb5dc99e6345cc3997e';
type Review = typeof raw;
type College = Parameters<typeof matchesReviewedInstitutionIdentity>[0] & { _id: unknown; status?: string; isDeleted?: boolean };
type Programme = Review['programmes'][number];

/** The reviewed manifest is a fixed source snapshot, not a configurable or importable catalogue. */
export function validateUniversityHyderabadProgrammeReview(input: unknown): Review {
    const serialized = JSON.stringify(input);
    if (!serialized || createHash('sha256').update(serialized).digest('hex') !== digest) throw new Error('Unreviewed UoH programme snapshot');
    // The exact hash covers every source page, label, route, duration and candidate.
    // Return the checked build-time manifest only, never caller-owned mutable data.
    return structuredClone(raw);
}
const reviewed = validateUniversityHyderabadProgrammeReview(raw);
const identities = cohort.institutions.filter(i => i.sourceId === reviewed.institution.sourceId &&
    i.name === reviewed.institution.name && i.city === reviewed.institution.city && i.state === reviewed.institution.state &&
    i.website === reviewed.institution.website && i.rankingSource === reviewed.institution.rankingSource);

/** No database queries or generic aliases: only the exact ranked issuer identity. */
export function matchUniversityHyderabadProgrammeReview(college: College): Review | null {
    const identity = identities.length === 1 ? identities[0] : null;
    if (!identity || !college._id || college.status !== 'published' || college.isDeleted !== false ||
        !matchesReviewedInstitutionIdentity(college, identity, rankedSourceMarker(identity.sourceId, identity.rankingSource))) return null;
    return structuredClone(reviewed);
}

const registryBridgeDigest='a99424c6ade1fb3bc1a22f20e874933f3caf5474ffb15bbb3dfea3053aa71243';
export const UNIVERSITY_HYDERABAD_REGISTRY_PROGRAMME_SECTION='university-hyderabad-programme-references';
const registryBridgeValid=createHash('sha256').update(JSON.stringify(registryBridge)).digest('hex')===registryBridgeDigest&&
    JSON.stringify(registryBridge.reviewedInstitution)===JSON.stringify(reviewed.institution)&&registryBridge.programmeReferenceCount===reviewed.programmes.length&&identities.length===1;
/** Separate exact source registry gate. Do not construct a fake College from a UGC listing or bypass the published College gate. */
function matchesUniversityHyderabadRegistryRow(row:Readonly<UgcRegistryRecord>,retrievedOn:unknown){
    if(!registryBridgeValid||retrievedOn!==registryBridge.ugcSource.retrievedOn||row.kind!=='university')return false;
    const r=registryBridge.ugcSource.record;
    return row.kind===r.kind&&row.sourceId===r.sourceId&&row.sourceRow===r.sourceRow&&row.name===r.name&&row.address===r.address&&row.pincode===r.pincode&&
        row.state===r.state&&row.status===r.status&&row.universityType===r.universityType&&row.websiteListed===r.websiteListed;
}
export function matchUniversityHyderabadRegistryProgrammeReview(row:Readonly<UgcRegistryRecord>,retrievedOn:unknown):Review|null {
    return matchesUniversityHyderabadRegistryRow(row,retrievedOn)?structuredClone(reviewed):null;
}
export function universityHyderabadRegistryProgrammeHref(row:Readonly<UgcRegistryRecord>,retrievedOn:unknown):string|null {
    return matchesUniversityHyderabadRegistryRow(row,retrievedOn)?'/official-institution-catalogue/university/ugc-university-4#'+UNIVERSITY_HYDERABAD_REGISTRY_PROGRAMME_SECTION:null;
}

/** Consolidate repeated references to the same source, preserving all literal PDF page locators. */
export function universityHyderabadProgrammeSources(review: Review, programme: Programme) {
    const refs = [...programme.programmeEvidence, ...programme.studyModeEvidence, ...programme.admissionRoute.evidence];
    return review.sources.flatMap(source => {
        const matching = refs.filter(ref => ref.sourceId === source.id);
        if (!matching.length) return [];
        const pages = [...new Set(matching.flatMap(ref => ref.pdfPages ?? []))].sort((a,b) => a-b);
        return [{ ...source, pages }];
    });
}
