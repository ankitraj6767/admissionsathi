import 'server-only';
import { BSON } from 'mongodb';
import raw from '../../../data/verified/nmc-pg-profile-evidence-2026-27.json';
import { validateNmcPgProfileEvidence } from '@/lib/nmc-pg-profile-evidence';
import { NMC_PG_SOURCE } from '@/lib/nmc-pg-source';
import { matchesReviewedInstitutionIdentity, reviewedInstitutionNames } from '@/lib/reviewed-institution-identity';
import { AuthorizationError, canAll, isStaff, type SessionActor } from '@/lib/auth/rbac';

export const NMC_REVIEW_ROUTE = '/admin/programmes/coverage/nmc-pg';
export const NMC_REFERENCE_COLLECTION = 'officialmedicalpgprogrammereferences';
export const NMC_REFERENCE_PREFIX = 'nmc-pg-2026-11-06:';
export const NMC_DRY_RUN_COMMAND = 'node --import tsx --conditions=react-server scripts/import-nmc-pg-programme-references.mjs --database=admissionssathi';
const reviewed = validateNmcPgProfileEvidence(raw);
const matrixDigest = '756f663af7098c0b5105b4466e325963e80fa31fa7ce9cd6cf44cf78734798f8';
const profileDigest = '4a8f3ef517618d58d5617b9738535bb4a4b6c6854aeafe060e35c50469979619';
export const NMC_REVIEW_PROFILES = reviewed.profiles;
export const NMC_REVIEW_SOURCE_ROWS = reviewed.profiles.reduce((sum, profile) => sum + profile.rows.length, 0);
export const NMC_REVIEW_DATE = reviewed.asOf;
export type NmcReviewProfile = typeof reviewed.profiles[number];
export type NmcReviewActor = Pick<SessionActor, 'roles' | 'permissions'>;
type Doc = Record<string, unknown>;
type College = {
    _id?: unknown; name: string; cityName?: string | null; stateName?: string | null; ownership?: string | null;
    status?: string; isDeleted?: boolean; dataSourceNote?: string | null; contact?: { website?: string | null } | null;
};
export type NmcAnchorState = 'matched' | 'missing' | 'ambiguous' | 'fingerprint';
export type NmcReferenceState = 'exact' | 'missing' | 'conflict' | 'blocked';
export type NmcReviewRow = { serial: number; state: NmcReferenceState; stored: boolean };
export type NmcProfileReview = { code: string; anchor: NmcAnchorState; collegeId?: string; rows: NmcReviewRow[] };
export type NmcReviewReport = {
    storedEditionDocs: number; matchedProfiles: number; unexpectedEditionDocs: number;
    counts: Record<NmcReferenceState, number>; profiles: NmcProfileReview[];
};

export function requireNmcReferenceReview(actor: NmcReviewActor): void {
    // Exactly the existing Programme manifest coverage permission boundary.
    if (!isStaff(actor) || !canAll(actor, ['college.read', 'college.update', 'course.read'])) throw new AuthorizationError();
}

const norm = (value: unknown) => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const idFor = (serial: number) => NMC_REFERENCE_PREFIX + serial;

export function parseNmcReviewQuery(query: Record<string, unknown>) {
    const selected = typeof query.profile === 'string' ? NMC_REVIEW_PROFILES.find(profile => profile.identity.code === query.profile) : undefined;
    return { check: query.check === '1', profile: selected ?? NMC_REVIEW_PROFILES[0] };
}
export function nmcReviewHref(profile: NmcReviewProfile, check = false) {
    const params = new URLSearchParams({ profile: profile.identity.code });
    if (check) params.set('check', '1');
    return NMC_REVIEW_ROUTE + '?' + params.toString();
}

function expectedDraft(profile: NmcReviewProfile, row: NmcReviewProfile['rows'][number], collegeId: unknown): Doc {
    // This is the exact reviewed shape, including BSON anchor type, not a
    // field-subset comparison. An unknown extra field is a conflict too.
    return {
        _id: idFor(row.serial), kind: 'official-medical-pg-programme-reference', reviewState: 'draft',
        issuer: 'National Medical Commission', sourceUrl: NMC_PG_SOURCE,
        sourcePdfPage: row.page, sourceSerial: row.serial, sourcePdfSha256: reviewed.sourcePdfSha256,
        reviewedMatrixSha256: matrixDigest, reviewedProfileSha256: profileDigest,
        sourcePublishedOn: reviewed.asOf, sourceReviewedOn: '2026-12-27', academicCycle: '2026–27',
        sourceInstitutionCode: profile.identity.code, sourceInstitutionName: profile.sourceInstitution,
        sourceProgrammeName: row.programme, sourceCourseType: row.type,
        approvedIntakeSnapshot: row.seats, approvedIntakeAsOf: reviewed.asOf,
        canonicalInstitutionSourceId: profile.identity.sourceId, institutionReferenceCollegeId: collegeId,
    };
}
const normalized = (record: Doc) => Object.fromEntries(Object.keys(record).sort().map(key => [key, record[key]]));
function sameDraft(a: Doc, b: Doc) {
    return BSON.EJSON.stringify(normalized(a), { relaxed: false }) === BSON.EJSON.stringify(normalized(b), { relaxed: false });
}

function resolveAnchor(colleges: College[], identity: NmcReviewProfile['identity']): { state: NmcAnchorState; college?: College } {
    // Same exact collision search as the CLI, including archived/soft-deleted
    // records and normalized name/state possibilities. No fuzzy matching.
    const options = colleges.filter(college =>
        (reviewedInstitutionNames(identity).some(name => norm(college.name) === norm(name)) && norm(college.stateName) === norm(identity.state))
        || (typeof college.dataSourceNote === 'string' && college.dataSourceNote.includes('(' + identity.sourceId + ')')));
    if (options.length !== 1) return { state: options.length ? 'ambiguous' : 'missing' };
    const college = options[0];
    if (!college._id || college.status !== 'published' || college.isDeleted !== false ||
        !matchesReviewedInstitutionIdentity(college, identity, identity.exactSourceMarker)) return { state: 'fingerprint' };
    return { state: 'matched', college };
}

/** In-memory diagnostic only. No records or unknown field values escape the
 * result. Missing draft is only asserted after an exact current anchor. */
export function compareNmcReferences(colleges: College[], registry: Doc[]): NmcReviewReport {
    const expected = new Set(NMC_REVIEW_PROFILES.flatMap(profile => profile.rows.map(row => idFor(row.serial))));
    const existing = new Map<string, Doc>();
    for (const record of registry) {
        const id = String(record._id);
        if (!id.startsWith(NMC_REFERENCE_PREFIX)) continue;
        if (existing.has(id)) throw new Error('Ambiguous registry identity');
        existing.set(id, record);
    }
    const counts: NmcReviewReport['counts'] = { exact: 0, missing: 0, conflict: 0, blocked: 0 };
    const profiles = NMC_REVIEW_PROFILES.map(profile => {
        const anchor = resolveAnchor(colleges, profile.identity);
        const id = anchor.college ? String(anchor.college._id) : '';
        const rows = profile.rows.map(row => {
            const stored = existing.get(idFor(row.serial));
            const state: NmcReferenceState = !anchor.college ? 'blocked' : !stored ? 'missing'
                : sameDraft(stored, expectedDraft(profile, row, anchor.college._id)) ? 'exact' : 'conflict';
            counts[state]++;
            return { serial: row.serial, state, stored: Boolean(stored) };
        });
        return { code: profile.identity.code, anchor: anchor.state, ...(/^[a-f0-9]{24}$/i.test(id) ? { collegeId: id } : {}), rows };
    });
    return {
        storedEditionDocs: existing.size, matchedProfiles: profiles.filter(profile => profile.anchor === 'matched').length,
        unexpectedEditionDocs: [...existing.keys()].filter(id => !expected.has(id)).length, counts, profiles,
    };
}
