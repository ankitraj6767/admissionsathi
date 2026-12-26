import 'server-only';
import first from '../../../data/verified/programmes-1.json';
import second from '../../../data/verified/programmes-2.json';
import third from '../../../data/verified/programmes-3.json';
import rankNeutral from '../../../data/verified/rank-neutral-programme-references-1.json';
import rankNeutralSecond from '../../../data/verified/rank-neutral-programme-references-2.json';
import rankNeutralThird from '../../../data/verified/rank-neutral-programme-references-3.json';
import rankNeutralFourth from '../../../data/verified/rank-neutral-programme-references-4.json';
import rankNeutralFifth from '../../../data/verified/rank-neutral-programme-references-5.json';
import rankNeutralSixth from '../../../data/verified/rank-neutral-programme-references-6.json';
import rankNeutralSeventh from '../../../data/verified/rank-neutral-programme-references-7.json';
import nongovernment from '../../../data/verified/nongovernment-programme-references-1.json';
import { validateNongovernmentProgrammeReferences, matchReviewedNongovernmentProgrammeInstitution } from '@/lib/nongovernment-programme-references';
import { validateRankNeutralProgrammeReferencesCohort2 } from '@/lib/rank-neutral-programme-references-cohort2';
import { validateRankNeutralProgrammeReferencesCohort3 } from '@/lib/rank-neutral-programme-references-cohort3';
import { validateRankNeutralProgrammeReferencesCohort4 } from '@/lib/rank-neutral-programme-references-cohort4';
import { validateRankNeutralProgrammeReferencesCohort5 } from '@/lib/rank-neutral-programme-references-cohort5';
import { validateRankNeutralProgrammeReferencesCohort6 } from '@/lib/rank-neutral-programme-references-cohort6';
import { validateRankNeutralProgrammeReferencesCohort7 } from '@/lib/rank-neutral-programme-references-cohort7';
import { validateRankNeutralProgrammeReferences, matchReviewedRankNeutralProgrammeInstitution } from '@/lib/rank-neutral-programme-references';
import underserved from '../../../data/verified/underserved-ug-programme-references-1.json';
import mapping2 from '../../../data/verified/programmes-2-mapping.json';
import mapping3 from '../../../data/verified/programmes-3-mapping.json';
import fee1 from '../../../data/verified/programme-fee-evidence-1.json';
import fee2 from '../../../data/verified/programme-fee-evidence-2.json';
import { validateProgrammeReferences, matchReviewedProgrammeInstitution, programmeReferenceCandidate, type ProgrammeReference } from '@/lib/programme-reference-fallback';
import { validateUnderservedProgrammeReferences, matchReviewedUnderservedProgrammeInstitution } from '@/lib/underserved-ug-programme-references';
import { resolveProgrammeFeeSchedules } from '@/lib/programme-fee-fallback';
import { loadFeeCohort3 } from '@/lib/programme-fee-cohort3';
import { isOfficialFeeEvidenceUrl, programmeFeeDatasetSchema, storedFeeScheduleListSchema, type ProgrammeFeeSchedule } from '@/lib/programme-fee-evidence';
import { AuthorizationError, canAll, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { expectedImportId } from '@/lib/admin/import-review';
import { slugify } from '@/lib/utils';

export type ProgrammeCoverageActor = Pick<SessionActor, 'roles' | 'permissions'>;
export function requireProgrammeCoverage(actor: ProgrammeCoverageActor): void {
    if (!isStaff(actor) || !canAll(actor, ['college.read', 'college.update', 'course.read'])) throw new AuthorizationError();
}
type Mapping = { slug: string; name: string; category: string; level: string; exact: boolean; strategy?: string };
type SeedProgramme = ProgrammeReference & { durationMonths?: number; studyMode?: string };
export type ManifestProgramme = { cohort: string; sourceId: string; institutionName: string; city: string; state: string; officialWebsite: string; programme: SeedProgramme; mapping?: Mapping };
const norm = (value: unknown) => String(value ?? '').normalize('NFKD').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]/g, '');
const keyOf = (sourceId: string, programmeName: string, url: string) => JSON.stringify([sourceId, programmeName, url]);
export const programmeManifestKey = (row: ManifestProgramme) => keyOf(row.sourceId, row.programme.programmeName, row.programme.programmeSourceUrl);
const feeProgrammeKey = (row: ProgrammeFeeSchedule) => keyOf(row.sourceId, row.programmeName, row.programmeSourceUrl);
export const feeManifestKey = (row: ProgrammeFeeSchedule) => JSON.stringify([feeProgrammeKey(row), row.academicCycle, row.campus ?? '']);

// Exact approved cohort-one importer mapping. No title similarity or fallback
// mapping for unmapped references (e.g. B.S. Physics).
const firstMapping = [
    [['B.Tech. in Computer Science and Engineering', 'B.Tech. in Computer Science & Engineering'], 'b-tech-cse', 'B.Tech Computer Science & Engineering', 'engineering'],
    [['B.Tech. in Aerospace Engineering'], 'b-tech-aerospace', 'B.Tech. in Aerospace Engineering', 'engineering'],
    [['B.Tech. in Mechanical Engineering'], 'b-tech-mechanical', 'B.Tech. in Mechanical Engineering', 'engineering'],
    [['B.Tech. in Electrical Engineering'], 'b-tech-electrical', 'B.Tech. in Electrical Engineering', 'engineering'],
    [['Post Graduate Programme in Management (PGP) – MBA', 'Master of Business Administration (MBA)'], 'mba', 'Master of Business Administration (MBA)', 'management'],
    [['One Year MBA (MBA-PGPX)'], 'mba-pgpx', 'One Year MBA (MBA-PGPX)', 'management'],
    [['Post Graduate Programme in Business Analytics (PGPBA) – MBA (Business Analytics)'], 'mba-business-analytics', 'MBA (Business Analytics)', 'management'],
    [['Post Graduate Programme in Management (PGP)'], 'pgp-management', 'Post Graduate Programme in Management (PGP)', 'management'],
    [['Post Graduate Programme in Finance (PGP-Finance)'], 'pgp-finance', 'Post Graduate Programme in Finance (PGP-Finance)', 'management'],
    [['Master of Business Administration - Agribusiness Management (MBA-ABM)'], 'mba-abm', 'Master of Business Administration - Agribusiness Management (MBA-ABM)', 'management'],
    [['Bachelor of Medicine and Bachelor of Surgery (M.B.B.S.)', 'Bachelor of Medicine and Bachelor of Surgery (MBBS)'], 'mbbs', 'MBBS', 'medical'],
    [['B.Sc. (Hons.) Nursing'], 'b-sc-hons-nursing', 'B.Sc. (Hons.) Nursing', 'nursing'],
    [['BSc Degree in Nursing'], 'b-sc-nursing', 'B.Sc Nursing', 'nursing'],
    [['Bachelor of Occupational Therapy (BOT)'], 'bot', 'Bachelor of Occupational Therapy (BOT)', 'paramedical'],
    [['Bachelor of Physiotherapy (BPT)'], 'bpt', 'Bachelor of Physiotherapy (BPT)', 'paramedical'],
    [['B.A., LL.B. (Hons.)', 'B.A.LL.B.(Hons.)'], 'ba-llb', 'BA LLB (Hons)', 'law', 'Integrated'],
    [['LL.M. (Master of Laws)', 'LL.M. (One Year)'], 'llm', 'LLM', 'law'],
] as const;
function mappingFor(cohort: string, sourceId: string, institution: string, p: SeedProgramme): Mapping | undefined {
    if (cohort === 'underserved' || cohort === 'rank-neutral' || cohort === 'nongovernment') return undefined;
    if (cohort === '1') {
        const m = firstMapping.find(row => row[0].some(name => norm(name) === norm(p.programmeName)));
        return m ? { slug: m[1], name: m[2], category: m[3], level: m[4] ?? p.level, exact: false } : undefined;
    }
    const source = cohort === '2' ? mapping2 : mapping3;
    const m = source.programmeMappings.find(row => row.sourceId === sourceId && row.exactInstitutionName === institution && row.exactProgrammeName === p.programmeName &&
        row.programmeSourceUrl === p.programmeSourceUrl && row.durationMonths === p.durationMonths && ('normalizedStudyMode' in row ? row.normalizedStudyMode : undefined) === (p.studyMode ? 'Full Time' : undefined)
        && (row.level === p.level || (row.level === 'Integrated' && p.level === 'Undergraduate')));
    return m ? { slug: m.canonicalCourseSlug, name: m.canonicalCourseName, category: m.categorySlug, level: m.level, strategy: m.strategy, exact: true } : undefined;
}
function loadSources(): { programmes: ManifestProgramme[]; fees: ProgrammeFeeSchedule[] } | null {
    try {
        const validated = validateProgrammeReferences([first, second, third]);
        const sourceOnly = validateUnderservedProgrammeReferences(underserved);
        const neutral = [...validateRankNeutralProgrammeReferences(rankNeutral), ...validateRankNeutralProgrammeReferencesCohort2(rankNeutralSecond), ...validateRankNeutralProgrammeReferencesCohort3(rankNeutralThird), ...validateRankNeutralProgrammeReferencesCohort4(rankNeutralFourth), ...validateRankNeutralProgrammeReferencesCohort5(rankNeutralFifth), ...validateRankNeutralProgrammeReferencesCohort6(rankNeutralSixth), ...validateRankNeutralProgrammeReferencesCohort7(rankNeutralSeventh)];
        const privateReferences = validateNongovernmentProgrammeReferences(nongovernment);
        const raw = [first, second, third];
        const programmes: ManifestProgramme[] = validated.flatMap(i => {
            const index = raw.findIndex(batch => batch.institutions.some(row => row.sourceId === i.sourceId));
            const source = raw[index].institutions.find(row => row.sourceId === i.sourceId)!;
            return i.programmes.map(ref => {
                const exact = source.programmes.find(p => p.programmeName === ref.programmeName && p.programmeSourceUrl === ref.programmeSourceUrl)!;
                const programme = { ...ref, durationMonths: exact.durationMonths, ...('studyMode' in exact && typeof exact.studyMode === 'string' ? { studyMode: exact.studyMode } : {}) };
                const cohort = String(index + 1);
                return { cohort, sourceId: i.sourceId, institutionName: i.institutionName, city: i.city, state: i.state, officialWebsite: i.officialWebsite, programme,
                    mapping: mappingFor(cohort, i.sourceId, i.institutionName, programme) };
            });
        });
        programmes.push(...sourceOnly.flatMap(i => i.programmes.map(programme => ({ cohort: 'underserved', sourceId: i.sourceId, institutionName: i.institutionName, city: i.city, state: i.state, officialWebsite: i.officialWebsite, programme }))));
        programmes.push(...neutral.flatMap(i => i.programmes.map(programme => ({ cohort: 'rank-neutral', sourceId: i.sourceId, institutionName: i.institutionName, city: i.city, state: i.state, officialWebsite: i.officialWebsite, programme }))));
        programmes.push(...privateReferences.flatMap(i => i.programmes.map(programme => ({ cohort: 'nongovernment', sourceId: i.sourceId, institutionName: i.institutionName, city: i.city, state: i.state, officialWebsite: i.officialWebsite, programme }))));
        const validatedFee = [fee1, fee2].flatMap(input => {
            const batch = programmeFeeDatasetSchema.parse(input);
            if (batch.rows.some(row => row.retrievedOn !== batch.retrievedOn || !isOfficialFeeEvidenceUrl(row.sourceUrl, row.sourceId) || !isOfficialFeeEvidenceUrl(row.programmeSourceUrl, row.sourceId))) throw new Error('Invalid source fee schedule');
            return batch.rows;
        });
        const thirdFees = loadFeeCohort3();
        if (!thirdFees.length) throw new Error('Incomplete third fee cohort');
        const fees = [...validatedFee, ...thirdFees];
        if (new Set(programmes.map(programmeManifestKey)).size !== programmes.length || new Set(fees.map(feeManifestKey)).size !== fees.length ||
            fees.some(row => !programmes.some(programme => programmeManifestKey(programme) === feeProgrammeKey(row)))) throw new Error('Reviewed source identity conflict');
        return { programmes, fees };
    } catch { return null; }
}
export const PROGRAMME_MANIFESTS = loadSources();

export type ProgrammeCollege = Parameters<typeof matchReviewedProgrammeInstitution>[0] & { slug: string; oversized?: boolean; };
export type ProgrammeCourse = { _id: unknown; slug?: string; name?: string; category?: unknown; categoryName?: string; status?: string; isDeleted?: boolean; level?: string; durationMonths?: number; studyModes?: string[]; oversized?: boolean; legacyReference?: boolean };
export type ProgrammeCategory = { _id: unknown; slug?: string; name?: string; status?: string; oversized?: boolean };
export type ProgrammeRelation = {
    _id: unknown; college?: unknown; course?: unknown; collegeName?: string; collegeSlug?: string; courseName?: string;
    specialization?: unknown; specializationName?: string; status?: string; level?: string; durationMonths?: number; durationLabel?: string; studyMode?: string;
    provenance?: { sourceId?: string; programmeSourceUrl?: string; admissionsUrl?: string; retrievedOn?: string };
    oversized?: boolean; legacyReference?: boolean;
};
type Snapshot = { colleges: ProgrammeCollege[]; courses: ProgrammeCourse[]; categories: ProgrammeCategory[]; relations: ProgrammeRelation[] };
export type EvidenceState = 'stored_exact' | 'source_only' | 'protected' | 'missing' | 'conflict';
export type EvidenceCounts = Record<EvidenceState, number>;
export const evidenceCounts = (rows: { state: EvidenceState }[]): EvidenceCounts => rows.reduce((acc, row) => { acc[row.state]++; return acc; }, { stored_exact: 0, source_only: 0, protected: 0, missing: 0, conflict: 0 });
export type ProgrammeRow = { source: ManifestProgramme; state: EvidenceState; reason: string; collegeId?: string; relationId?: string };
export type FeeRow = { source: ProgrammeFeeSchedule; state: EvidenceState; reason: string; relationId?: string };
export type FeeProjection = { _id: unknown; feePresent?: boolean; feeEvidence?: unknown; oversized?: boolean };
const id = (value: unknown): string | undefined => /^[a-f0-9]{24}$/i.test(String(value)) ? String(value).toLowerCase() : undefined;
const same = (a: unknown, b: unknown) => id(a) !== undefined && id(a) === id(b);
const result = (source: ManifestProgramme, state: EvidenceState, reason: string, collegeId?: string, relationId?: string): ProgrammeRow => ({ source, state, reason, collegeId, relationId });

export function classifyProgramme(source: ManifestProgramme, snapshot: Snapshot): ProgrammeRow {
    const p = source.programme;
    const expectedId = expectedImportId('college:' + source.sourceId);
    const expectedSlug = slugify(source.institutionName + ' ' + source.city);
    const candidates = snapshot.colleges.filter(c => (c.name === source.institutionName && c.cityName === source.city) || c.slug === expectedSlug || id(c._id) === expectedId || c.dataSourceNote?.includes('(' + source.sourceId + ')'));
    const exact = candidates.filter(c => (matchReviewedProgrammeInstitution(c) ?? matchReviewedUnderservedProgrammeInstitution(c) ?? matchReviewedRankNeutralProgrammeInstitution(c) ?? matchReviewedNongovernmentProgrammeInstitution(c))?.sourceId === source.sourceId);
    if (exact.length !== 1 || candidates.length !== 1) return result(source, candidates.length ? 'conflict' : 'missing', candidates.length ? 'Existing identity signals do not resolve to one exact published issuer-backed institution.' : 'No exact reviewed institution identity found.');
    const college = exact[0], collegeId = id(college._id);
    if (!collegeId) return result(source, 'conflict', 'Stored institution identifier is invalid.');
    const relations = snapshot.relations.filter(relation => same(relation.college, college._id));
    // Same public fallback rule: all-status relation absence and denormalized links absent.
    const candidate = !relations.length ? programmeReferenceCandidate(college, []) : null;
    if (candidate?.sourceId === source.sourceId && candidate.programmes.some(ref => ref.programmeName === p.programmeName && ref.programmeSourceUrl === p.programmeSourceUrl)) {
        return result(source, 'source_only', 'Exact public source-only reference may render at a fresh build because no stored relation or course link exists. Not an active programme record.', collegeId);
    }
    const mapping = source.mapping;
    const nameRelated = relations.filter(relation => relation.courseName === p.programmeName || (relation.provenance?.sourceId === source.sourceId && relation.provenance.programmeSourceUrl === p.programmeSourceUrl));
    if (!mapping) return result(source, nameRelated.length || college.courses?.length ? 'protected' : 'missing', 'Reference-only/unmapped identity; no approved canonical importer mapping. Any existing catalogue relation is preserved.', collegeId, nameRelated.length === 1 ? id(nameRelated[0]._id) : undefined);
    const courses = snapshot.courses.filter(c => c.slug === mapping.slug || norm(c.name) === norm(mapping.name));
    if (courses.length > 1) return result(source, 'conflict', 'Ambiguous exact canonical course identity.', collegeId);
    if (!courses.length) return result(source, nameRelated.length ? 'conflict' : 'missing', 'Exact canonical course identity missing; no approved stored relation established.', collegeId);
    const course = courses[0];
    const mapped = relations.filter(relation => same(relation.course, course._id));
    const union = Array.from(new Set([...mapped, ...nameRelated]));
    if (union.length > 1) return result(source, 'conflict', 'Multiple exact course/relation candidates, including specialized or inactive variants. Preserve them for manual review.', collegeId);
    if (!union.length) return result(source, college.courses?.some(link => same(link, course._id)) ? 'protected' : 'missing', 'No exact stored relation found; any other relations or denormalized course links suppress public source fallback.', collegeId);
    const rel = union[0], relId = id(rel._id);
    const category = snapshot.categories.filter(cat => same(cat._id, course.category) && cat.status === 'active' && (mapping.strategy === 'reuse-existing-exact-bds' ? ['medical', 'dental'].includes(cat.slug ?? '') : cat.slug === mapping.category));
    const mode = p.studyMode ? 'Full Time' : undefined;
    const exactCourse = id(course._id) && course.legacyReference !== true && course.slug === mapping.slug && (mapping.exact ? course.name === mapping.name : norm(course.name) === norm(mapping.name)) &&
        course.status === 'published' && course.isDeleted === false && course.level === mapping.level && course.durationMonths === p.durationMonths && (!mode || course.studyModes?.includes(mode)) &&
        category.length === 1 && (!mapping.exact || course.categoryName === category[0].name);
    if (!relId || rel.legacyReference === true || !exactCourse || !same(rel.course, course._id) || rel.courseName !== p.programmeName || rel.collegeName !== college.name || rel.collegeSlug !== college.slug) return result(source, 'conflict', 'Stored course or relation identity, publication, active category, level, duration or denormalized identity differs.', collegeId, relId);
    if (rel.status !== 'active' || rel.specialization || rel.specializationName || !college.courses?.some(link => same(link, course._id))) return result(source, 'protected', 'Existing relation is inactive/specialized or its college course link is missing. Preserve for manual review.', collegeId, relId);
    if (rel.level !== mapping.level || rel.durationMonths !== p.durationMonths || rel.durationLabel !== p.durationLabel || (mode && rel.studyMode !== mode)
        || rel.provenance?.sourceId !== source.sourceId || rel.provenance.programmeSourceUrl !== p.programmeSourceUrl || rel.provenance.admissionsUrl !== p.admissionsUrl || rel.provenance.retrievedOn !== p.retrievedOn) {
        return result(source, 'protected', 'Active editor-managed relation exists, but reviewed duration or provenance differs or is incomplete. Do not replace its current values.', collegeId, relId);
    }
    return result(source, 'stored_exact', 'Exact active college/course relation, canonical mapping and reviewed issuer provenance are recorded. This does not verify current admissions.', collegeId, relId);
}
function canonical(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(canonical);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, canonical(v)]));
    return value;
}
export function classifyFee(source: ProgrammeFeeSchedule, programmeRow: ProgrammeRow | undefined, snapshot: Snapshot, feeRows: FeeProjection[]): FeeRow {
    const response = (state: EvidenceState, reason: string): FeeRow => ({ source, state, reason, relationId: programmeRow?.relationId });
    if (programmeRow?.state !== 'stored_exact') return response(programmeRow?.state === 'source_only' ? 'missing' : programmeRow?.state ?? 'missing', 'Exact active stored programme relation not established; a fee source manifest alone is not a renderable programme fee record.');
    const college = snapshot.colleges.find(c => id(c._id) === programmeRow.collegeId);
    const relation = snapshot.relations.find(r => id(r._id) === programmeRow.relationId);
    const field = feeRows.find(row => id(row._id) === programmeRow.relationId);
    if (!college || !relation || !field) return response('conflict', 'Stored fee-field snapshot unavailable for this relation; review its current editor record.');
    const validRelation = { ...relation, courseName: relation.courseName! };
    const profile = { ...college, cityName: college.cityName ?? undefined, stateName: college.stateName ?? undefined, dataSourceNote: college.dataSourceNote ?? undefined, contact: college.contact ?? undefined };
    const expected = resolveProgrammeFeeSchedules(profile, validRelation).schedules.find(schedule => feeManifestKey(schedule) === feeManifestKey(source));
    if (!expected) return response('conflict', 'Existing exact relation did not satisfy the reviewed fee-source fallback identity guard.');
    if (!field.feePresent) return response('source_only', 'No stored fee field; the exact reviewed schedule is eligible for the source-only fallback at a fresh build.');
    const parsed = storedFeeScheduleListSchema.safeParse(field.feeEvidence);
    if (!parsed.success) return response('conflict', 'Present stored fee evidence is invalid; public fallback is deliberately suppressed.');
    const actual = resolveProgrammeFeeSchedules(profile, { ...validRelation, feeEvidence: field.feeEvidence }).schedules.find(schedule => feeManifestKey(schedule) === feeManifestKey(source));
    if (actual && JSON.stringify(canonical(actual)) === JSON.stringify(canonical(expected))) return response('stored_exact', 'Exact reviewed schedule, facts, evidence ID/hash and issuer provenance are recorded. Not an independent current fee quotation.');
    return response('protected', 'Stored fee field exists but this exact schedule is absent or differs; explicit editor evidence (including empty fields) suppresses the public fallback.');
}
export function programmeCoverageRows(snapshot: Snapshot): ProgrammeRow[] {
    return PROGRAMME_MANIFESTS?.programmes.map(source => classifyProgramme(source, snapshot)) ?? [];
}
export function feeCoverageRows(snapshot: Snapshot, programmes: ProgrammeRow[], feeRows: FeeProjection[]): FeeRow[] {
    const byKey = new Map(programmes.map(row => [programmeManifestKey(row.source), row]));
    return PROGRAMME_MANIFESTS?.fees.map(source => classifyFee(source, byKey.get(feeProgrammeKey(source)), snapshot, feeRows)) ?? [];
}
