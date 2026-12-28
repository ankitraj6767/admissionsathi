import 'server-only';

import { Types, type FilterQuery } from 'mongoose';
import { CollegeCourse, type CollegeCourseDoc } from '@/db/models/college.model';
import { connectToDatabase } from '@/db/connect';
import { AuthorizationError, canAll, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { ConflictError, NotFoundError, StaleDataError } from '@/lib/action-helpers';
import { escapeRegex } from '@/lib/utils';
import { safeRecordedProgrammeSource } from '@/lib/programme-source-policy';
import { ADMISSION_STATES, PROGRAMME_STUDY_MODES, admissionState, programmeEvidenceSchema, type AdmissionState, type ProgrammeStudyMode } from '@/schemas/programme-evidence.schema';

const PAGE_SIZE = 20;
const STATUSES = ['active', 'inactive', 'archived', 'all'] as const;
export type ProgrammeListStatus = typeof STATUSES[number];
type ProgrammeListAdmission = AdmissionState | 'all';

export interface ProgrammeReviewQuery {
    q: string;
    college: string;
    admission: ProgrammeListAdmission;
    status: ProgrammeListStatus;
    page: number;
}

/** A supplied malformed scope must not become the unfiltered programme list. */
export function parseProgrammeReviewQuery(params: Record<string, unknown>): ProgrammeReviewQuery | null {
    for (const key of ['q', 'college', 'admission', 'status', 'page'] as const) {
        if (params[key] !== undefined && typeof params[key] !== 'string') return null;
    }
    const q = typeof params.q === 'string' ? params.q.trim() : '';
    const college = typeof params.college === 'string' ? params.college : '';
    const admission = params.admission === undefined ? 'all' : params.admission;
    const status = params.status === undefined ? 'active' : params.status;
    const page = params.page === undefined ? 1
        : typeof params.page === 'string' && /^[1-9][0-9]{0,3}$/.test(params.page) ? Number(params.page) : NaN;
    if (q.length > 100 || (params.college !== undefined && !/^[a-z0-9][a-z0-9-]{0,139}$/.test(college))
        || !(admission === 'all' || ADMISSION_STATES.some(value => value === admission))
        || !STATUSES.some(value => value === status)
        || !Number.isSafeInteger(page) || page < 1 || page > 1000) return null;
    return { q, college, admission: admission as ProgrammeListAdmission, status: status as ProgrammeListStatus, page };
}

function isValidProgrammeReviewQuery(query: ProgrammeReviewQuery | null): query is ProgrammeReviewQuery {
    return Boolean(query && typeof query.q === 'string' && query.q === query.q.trim() && query.q.length <= 100
        && typeof query.college === 'string' && (!query.college || /^[a-z0-9][a-z0-9-]{0,139}$/.test(query.college))
        && (query.admission === 'all' || ADMISSION_STATES.some(value => value === query.admission))
        && STATUSES.some(value => value === query.status)
        && Number.isSafeInteger(query.page) && query.page >= 1 && query.page <= 1000);
}

export function programmeReviewHref(query: ProgrammeReviewQuery, patch: Partial<ProgrammeReviewQuery> = {}): string {
    const merged = { ...query, ...patch };
    const params = new URLSearchParams();
    if (merged.q) params.set('q', merged.q);
    if (merged.college) params.set('college', merged.college);
    if (merged.status !== 'active') params.set('status', merged.status);
    if (merged.admission !== 'all') params.set('admission', merged.admission);
    if (merged.page > 1) params.set('page', String(merged.page));
    const suffix = params.toString();
    return '/admin/programmes' + (suffix ? '?' + suffix : '');
}

function requireProgrammeReader(actor: Pick<SessionActor, 'roles' | 'permissions'>) {
    if (!isStaff(actor) || !canAll(actor, ['college.read'])) throw new AuthorizationError();
}

export function canEditProgrammeEvidence(actor: Pick<SessionActor, 'roles' | 'permissions'>): boolean {
    return isStaff(actor) && canAll(actor, ['college.read', 'college.update']);
}

const projection = {
    collegeName: 1, collegeSlug: 1, courseName: 1, specializationName: 1, level: 1,
    durationLabel: 1, studyMode: 1, admissionOpen: 1, applicationDeadline: 1,
    status: 1, provenance: 1, updatedAt: 1,
} as const;

export interface ProgrammeEvidenceRow {
    id: string;
    collegeName: string;
    collegeSlug: string;
    courseName: string;
    specializationName?: string;
    level: string;
    durationLabel: string;
    studyMode: ProgrammeStudyMode;
    admissionStatus: AdmissionState;
    applicationDeadline?: string;
    status: string;
    updatedAt?: string;
    provenance?: NonNullable<CollegeCourseDoc['provenance']>;
}

function isoDate(value: unknown): string | undefined {
    if (value === null || value === undefined || value === '') return undefined;
    const date = value instanceof Date ? value : new Date(String(value));
    return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function toProgrammeRecord(row: CollegeCourseDoc): ProgrammeEvidenceRow {
    return {
        id: String(row._id),
        collegeName: row.collegeName,
        collegeSlug: row.collegeSlug,
        courseName: row.courseName,
        specializationName: row.specializationName,
        level: row.level,
        durationLabel: row.durationLabel,
        studyMode: (PROGRAMME_STUDY_MODES as readonly string[]).includes(row.studyMode ?? '')
            ? row.studyMode as ProgrammeStudyMode : 'unknown',
        admissionStatus: admissionState(row.admissionOpen),
        applicationDeadline: isoDate(row.applicationDeadline),
        status: row.status==='active'||row.status==='inactive'||row.status==='archived' ? row.status : 'unknown',
        updatedAt: isoDate(row.updatedAt),
        provenance: row.provenance,
    };
}

/** No writes, bounded page reads; access is checked independently of route guards. */
export async function listProgrammeEvidence(
    actor: Pick<SessionActor, 'roles' | 'permissions'>,
    query: ProgrammeReviewQuery | null,
) {
    requireProgrammeReader(actor);
    if (!isValidProgrammeReviewQuery(query)) throw new ConflictError('Choose valid, unambiguous programme review filters.');
    await connectToDatabase();
    const filter: FilterQuery<CollegeCourseDoc> = {};
    // Mongo equality matches elements of arrays; indexed scalar predicates
    // remain, while expressions enforce the same exact states as the renderer.
    const scope: Record<string, unknown>[] = [];
    if (query.status !== 'all') {
        filter.status = query.status;
        scope.push({ $eq: ['$status', query.status] });
    }
    if (query.college) {
        filter.collegeSlug = query.college;
        scope.push({ $eq: ['$collegeSlug', query.college] });
    }
    if (query.admission === 'open' || query.admission === 'closed') {
        const open = query.admission === 'open';
        filter.admissionOpen = open;
        scope.push({ $eq: ['$admissionOpen', open] });
    } else if (query.admission === 'unknown') {
        scope.push({ $ne: [{ $type: '$admissionOpen' }, 'bool'] });
    }
    if (scope.length) filter.$expr = { $and: scope };
    if (query.q) {
        const expression = new RegExp(escapeRegex(query.q), 'i');
        filter.$or = [{ collegeName: expression }, { courseName: expression }, { specializationName: expression }];
    }
    const [rows, total] = await Promise.all([
        CollegeCourse.find(filter).select(projection).sort({ updatedAt: -1, _id: 1 })
            .skip((query.page - 1) * PAGE_SIZE).limit(PAGE_SIZE).maxTimeMS(8000).lean<CollegeCourseDoc[]>().exec(),
        CollegeCourse.countDocuments(filter).maxTimeMS(8000).exec(),
    ]);
    return { rows: rows.map(toProgrammeRecord), total, pageSize: PAGE_SIZE };
}

export async function getProgrammeEvidence(
    actor: Pick<SessionActor, 'roles' | 'permissions'>,
    id: string,
): Promise<ProgrammeEvidenceRow | null> {
    requireProgrammeReader(actor);
    if (!/^[a-f0-9]{24}$/i.test(id)) return null;
    await connectToDatabase();
    const row = await CollegeCourse.findById(id).select(projection).maxTimeMS(8000).lean<CollegeCourseDoc>().exec();
    return row ? toProgrammeRecord(row) : null;
}

/**
 * Update only provenance, admission status and study mode. Never upsert,
 * alter college/course identity, write unknown as false, or remove imported
 * evidence IDs/additional links. The timestamp prevents lost admin updates.
 */
export async function updateProgrammeEvidence(actor: SessionActor, untrusted: unknown) {
    if (!canEditProgrammeEvidence(actor)) throw new AuthorizationError();
    const input = programmeEvidenceSchema.parse(untrusted);
    if (!Types.ObjectId.isValid(actor.id)) throw new AuthorizationError('The editor account could not be identified.');
    await connectToDatabase();

    const current = await CollegeCourse.findById(input.id).select(projection).maxTimeMS(8000).lean<CollegeCourseDoc>().exec();
    if (!current) throw new NotFoundError('Programme record not found.');
    const previous = toProgrammeRecord(current);
    if (!previous.updatedAt || new Date(previous.updatedAt).getTime() !== new Date(input.expectedUpdatedAt).getTime()) {
        throw new StaleDataError();
    }
    const hasNewEvidence = Boolean(input.programmeSourceUrl && input.admissionsUrl && input.retrievedOn);
    if (!hasNewEvidence && current.provenance) {
        throw new ConflictError('Existing provenance cannot be erased from this editor. Keep the official source fields, or replace them with reviewed sources.');
    }

    const set: Record<string, unknown> = { updatedBy: actor.id };
    const unset: Record<string, 1> = {};
    if (input.admissionStatus === 'unknown') unset.admissionOpen = 1;
    else set.admissionOpen = input.admissionStatus === 'open';
    if (input.studyMode === 'unknown') unset.studyMode = 1;
    else set.studyMode = input.studyMode;

    if (hasNewEvidence) {
        const sourceId=current.provenance?.sourceId;
        if(!safeRecordedProgrammeSource(input.programmeSourceUrl,sourceId)
            ||!safeRecordedProgrammeSource(input.admissionsUrl,sourceId,'admissions')) {
            throw new ConflictError('An imported programme must retain a recognized institution or applicable admissions issuer source. Replace unrelated links with reviewed institutional references.');
        }
        set.provenance = {
            ...current.provenance,
            // Preserve the import's stable source identity, or assign an editorial
            // identity once to a formerly unsourced record.
            sourceId: current.provenance?.sourceId || 'manual:' + input.id,
            programmeSourceUrl: input.programmeSourceUrl,
            admissionsUrl: input.admissionsUrl,
            retrievedOn: input.retrievedOn,
            // An empty note explicitly clears only that editable note, never other evidence.
            evidenceNote: input.evidenceNote || undefined,
        };
    }

    const updated = await CollegeCourse.findOneAndUpdate(
        { _id: input.id, updatedAt: new Date(input.expectedUpdatedAt) },
        { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) },
        { new: true, runValidators: true, upsert: false, maxTimeMS: 8000 },
    ).select(projection).lean<CollegeCourseDoc>().exec();
    if (!updated) throw new StaleDataError();
    return { previous, updated: toProgrammeRecord(updated) };
}
