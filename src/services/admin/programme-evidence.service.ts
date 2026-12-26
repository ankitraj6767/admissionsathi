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

export function parseProgrammeReviewQuery(params: Record<string, string | string[] | undefined>): ProgrammeReviewQuery {
    const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
    const college = typeof params.college === 'string' && /^[a-z0-9][a-z0-9-]{0,139}$/.test(params.college) ? params.college : '';
    const admission = typeof params.admission === 'string' && (ADMISSION_STATES as readonly string[]).includes(params.admission)
        ? params.admission as AdmissionState : 'all';
    const status = typeof params.status === 'string' && (STATUSES as readonly string[]).includes(params.status)
        ? params.status as ProgrammeListStatus : 'active';
    const page = typeof params.page === 'string' && /^\d{1,4}$/.test(params.page)
        ? Math.max(1, Math.min(1000, Number(params.page))) : 1;
    return { q, college, admission, status, page };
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
        status: row.status,
        updatedAt: isoDate(row.updatedAt),
        provenance: row.provenance,
    };
}

/** No writes, bounded page reads; access is checked independently of route guards. */
export async function listProgrammeEvidence(
    actor: Pick<SessionActor, 'roles' | 'permissions'>,
    query: ProgrammeReviewQuery,
) {
    requireProgrammeReader(actor);
    await connectToDatabase();
    const filter: FilterQuery<CollegeCourseDoc> = {};
    if (query.status !== 'all') filter.status = query.status;
    if (query.college) filter.collegeSlug = query.college;
    if (query.admission === 'open') filter.admissionOpen = true;
    if (query.admission === 'closed') filter.admissionOpen = false;
    if (query.admission === 'unknown') filter.admissionOpen = { $nin: [true, false] };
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
