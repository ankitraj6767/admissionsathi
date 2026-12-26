import 'server-only';
import { createHash } from 'node:crypto';
import { AuthorizationError, canAll, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { validateUgcDebManifest } from '@/lib/official-ugc-deb-programmes';
import rawManifest from '../../../data/verified/ugc-deb-july-2026-programmes.json';
import crosswalk from '../../../data/verified/ugc-deb-july-2026-crosswalk.json';

const sourceManifest = validateUgcDebManifest(rawManifest);
const expectedManifestDigest = '6b85e528ff29df400d07cd42ca04d6d1a8ee6820a45a1a734cd550514d355be2';
const crosswalkDigest = '1cbf4fb98567d281ebce05afcb162baea901c73b48b4aabd217a6db252c05acb';
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
const key = (name: string, state: string) => JSON.stringify([norm(name), norm(state)]);
if (hash(JSON.stringify(crosswalk)) !== crosswalkDigest || crosswalk.sourceProgrammesDigest !== expectedManifestDigest) {
    throw new Error('UGC-DEB reviewed crosswalk differs from its pinned digest');
}
const identity = new Map(crosswalk.institutions.map(c => [key(c.sourceInstitution,c.sourceState), c]));
const degree = crosswalk.genericDegreeReferenceMappings[0];

const expected = new Map(sourceManifest.records.map(row => {
    const candidate = identity.get(key(row.institution,row.state));
    const generic = norm(row.programme) === norm(degree.sourceTitle) && row.level === degree.sourceLevel;
    const _id = 'ugc-deb-july-2026:' + hash(JSON.stringify([sourceManifest.year, sourceManifest.session,
        ...[row.institution,row.institutionType,row.state,row.programme,row.mode,row.level??''].map(norm)]));
    const record = {
        _id,
        kind: 'official-programme-listing-reference',
        sourceUrl: sourceManifest.sourceUrl,
        sourceRetrievedOn: sourceManifest.retrievedOn,
        sourceManifestSha256: expectedManifestDigest,
        academicYear: sourceManifest.year, session: sourceManifest.session,
        sourceRows: row.sourceRows,
        institutionName: row.institution, institutionType: row.institutionType, state: row.state,
        programmeName: row.programme, studyModeSource: row.mode, levelSource: row.level,
        ...(candidate ? { reviewedCanonicalInstitutionSourceId:candidate.sourceId, reviewedCanonicalInstitutionEvidenceUrl:candidate.canonicalSourceUrl } : {}),
        ...(generic ? { reviewedGenericDegreeCandidateSlug:degree.canonicalCourseSlug } : {}),
    };
    return [_id, record] as const;
}));
export const UGC_DEB_REGISTRY_COLLECTION = 'officialprogrammeofferings';
export const UGC_DEB_REGISTRY_IDS = [...expected.keys()];
export const ugcDebCrosswalkSummary = {
    sourceRows: expected.size,
    candidateInstitutions: identity.size,
    institutionCandidateRows: [...expected.values()].filter(r=>r.reviewedCanonicalInstitutionSourceId).length,
    genericDegreeCandidateRows: [...expected.values()].filter(r=>r.reviewedGenericDegreeCandidateSlug).length,
    bothCandidates: [...expected.values()].filter(r=>r.reviewedGenericDegreeCandidateSlug&&r.reviewedCanonicalInstitutionSourceId).length,
    reviewedOn: crosswalk.reviewedOn,
};
type Actor = Pick<SessionActor, 'roles' | 'permissions'>;
export function requireUgcDebCoverage(actor: Actor) {
    if (!isStaff(actor)||!canAll(actor,['college.read','college.update','course.read'])) throw new AuthorizationError();
}
export type RegistryProjection = { _id: string; row: unknown };
export type UgcDebCoverageReport = {
    expected: number; exactStored: number; missing: number; protectedConflicts: number;
    storedInstitutionReference: number; storedGenericDegreeReference: number; storedBothReferences: number;
    storedSourceOnly: number;
};
const isRecord = (v:unknown):v is Record<string,unknown> => Boolean(v)&&typeof v==='object'&&!Array.isArray(v);
function bsonObjectId(value: unknown): boolean {
    if (!isRecord(value)||value._bsontype!=='ObjectId') return false;
    try { return /^[a-fA-F0-9]{24}$/.test(String(value)); } catch { return false; }
}

/** Counts only reviewed source identities; any unexpected field/link is protected. */
export function summarizeUgcDebStoredRegistry(rows: readonly RegistryProjection[]): UgcDebCoverageReport | null {
    const report: UgcDebCoverageReport = {expected:expected.size,exactStored:0,missing:expected.size,protectedConflicts:0,
        storedInstitutionReference:0,storedGenericDegreeReference:0,storedBothReferences:0,storedSourceOnly:0};
    const seen = new Set<string>();
    for (const entry of rows) {
        const target=expected.get(entry._id);
        if (!target||seen.has(entry._id)) return null;
        seen.add(entry._id); report.missing--;
        const stored=entry.row;
        if (!isRecord(stored)) { report.protectedConflicts++; continue; }
        const {institutionReferenceCollegeId:college,genericDegreeReferenceCourseId:course,...sourceFacts}=stored;
        const rawKeys=Object.keys(sourceFacts).sort();
        const expectedKeys=Object.keys(target).sort();
        const fields=target as Record<string,unknown>;
        const sourceMatches=JSON.stringify(rawKeys)===JSON.stringify(expectedKeys)&&rawKeys.every(k=>JSON.stringify(sourceFacts[k])===JSON.stringify(fields[k]));
        const hasCollege=Object.hasOwn(stored,'institutionReferenceCollegeId');
        const hasCourse=Object.hasOwn(stored,'genericDegreeReferenceCourseId');
        if (!sourceMatches||(hasCollege&&(!target.reviewedCanonicalInstitutionSourceId||!bsonObjectId(college)))||
            (hasCourse&&(!target.reviewedGenericDegreeCandidateSlug||!bsonObjectId(course)))) {
            report.protectedConflicts++; continue;
        }
        report.exactStored++;
        if (hasCollege) report.storedInstitutionReference++;
        if (hasCourse) report.storedGenericDegreeReference++;
        if (hasCollege&&hasCourse) report.storedBothReferences++;
        if (!hasCollege&&!hasCourse) report.storedSourceOnly++;
    }
    return report;
}

/** Source fingerprints only; no mutation and no private fields reach the UI. */
export function ugcDebExpectedRegistryRowsForTest() { return [...expected.values()].map(row=>structuredClone(row)); }
