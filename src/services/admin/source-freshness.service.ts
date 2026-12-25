import 'server-only';
import type { PipelineStage } from 'mongoose';
import { connectToDatabase, mongoose } from '@/db/connect';
import '@/db/models/college.model';
import '@/db/models/exam.model';
import '@/db/models/finance.model';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { escapeRegex } from '@/lib/utils';
import { SOURCE_FAMILIES, SOURCE_SCAN_LIMIT, SOURCE_PAGE_SIZE, MAX_FEE_SCHEDULES, indiaDayStart, classifyFreshness, filterFreshnessRows,
    type SourceFamily, type FreshnessQuery, type RawFreshnessRecord, type FreshnessRow } from '@/lib/admin/source-freshness';

type Expr = Record<string, unknown>;
const asString = (field: string): Expr => ({ $convert: { input: field, to: 'string', onError: '', onNull: '' } });
const boundedText = (field: string, max = 200): Expr => ({ $substrCP: [asString(field), 0, max] });
const title = (...fields: string[]): Expr => ({ $concat: fields.flatMap((field, index) => index ? [' · ', boundedText(field)] : [boundedText(field)]) });
const present = (field: string): Expr => ({ $ne: [{ $trim: { input: asString(field) } }, ''] });
const array = (field: string): Expr => ({ $cond: [{ $isArray: field }, field, []] });
const boundedStringValue = (field: string, max: number): Expr => ({
    $cond: [{ $and: [{ $eq: [{ $type: field }, 'string'] }, { $lte: [{ $strLenCP: asString(field) }, max] }] }, field, null],
});
const dateValue = (field: string): Expr => ({
    $switch: {
        branches: [
            { case: { $eq: [{ $type: field }, 'date'] }, then: field },
            { case: { $in: [{ $type: field }, ['missing', 'null']] }, then: null },
            { case: { $and: [{ $eq: [{ $type: field }, 'string'] }, { $lte: [{ $strLenCP: asString(field) }, 32] }] }, then: field },
        ], default: 'invalid-recorded-date',
    },
});
const source = (label: string, field: string) => ({ label, value: boundedStringValue(field, 2000) });

export function permittedSourceFamilies(actor: Pick<SessionActor, 'permissions' | 'roles'>): SourceFamily[] {
    if (!isStaff(actor) || !can(actor, 'college.read')) throw new AuthorizationError();
    return SOURCE_FAMILIES.filter(family => can(actor, family.permission));
}

const specs: Record<SourceFamily['key'], { model: string; search: string[]; sort: string; status: 'active' | 'published'; projection: Record<string, unknown> }> = {
    programmes: {
        model: 'CollegeCourse', search: ['collegeName', 'courseName', 'specializationName'], sort: 'provenance.retrievedOn', status: 'active',
        projection: {
            title: title('$collegeName', '$courseName'), context: boundedText('$specializationName'), retrieval: dateValue('$provenance.retrievedOn'),
            sources: [source('Programme source', '$provenance.programmeSourceUrl'), source('Admissions source', '$provenance.admissionsUrl')],
            notePresent: present('$provenance.evidenceNote'), sourceIdentityPresent: present('$provenance.sourceId'), admissionKnown: { $eq: [{ $type: '$admissionOpen' }, 'bool'] }, admissionOpen: '$admissionOpen',
        },
    },
    fees: {
        model: 'CollegeCourse', search: ['collegeName', 'courseName', 'specializationName'], sort: 'feeEvidence.retrievedOn', status: 'active',
        projection: {
            title: title('$collegeName', '$courseName'), context: boundedText('$specializationName'),
            scheduleCount: { $size: array('$feeEvidence') },
            schedules: { $map: {
                input: { $slice: [array('$feeEvidence'), MAX_FEE_SCHEDULES] }, as: 'schedule',
                in: { source: boundedStringValue('$$schedule.sourceUrl', 2000), retrievedOn: dateValue('$$schedule.retrievedOn'), cycle: boundedStringValue('$$schedule.academicCycle', 16),
                    historical: '$$schedule.historical', hasFacts: { $gt: [{ $size: array('$$schedule.fees') }, 0] } },
            } },
        },
    },
    rankings: {
        model: 'Ranking', search: ['collegeName', 'publisher', 'categoryName'], sort: 'sourceRetrievedAt', status: 'active',
        projection: {
            title: title('$collegeName', '$publisher'), context: title('$categoryName', '$year'), retrieval: dateValue('$sourceRetrievedAt'),
            sources: [source('Ranking reference', '$sourceUrl')], notePresent: present('$sourceNote'),
        },
    },
    'exam-dates': {
        model: 'ExamDate', search: ['examShortName', 'event'], sort: 'sourceRetrievedAt', status: 'active',
        projection: {
            title: title('$examShortName', '$event'), context: title('$examYear', '$sessionLabel'), retrieval: dateValue('$sourceRetrievedAt'),
            sources: [source('Calendar source', '$sourceUrl')], notePresent: present('$sourceNote'), eventDate: dateValue('$startDate'), tentative: '$isTentative',
        },
    },
    scholarships: {
        model: 'Scholarship', search: ['name', 'provider'], sort: 'sourceRetrievedAt', status: 'published',
        projection: {
            title: title('$name', '$provider'), retrieval: dateValue('$sourceRetrievedAt'),
            sources: [source('Scheme source', '$sourceUrl'), source('Application portal', '$applicationUrl')],
            notePresent: present('$sourceNote'), deadline: dateValue('$applicationDeadline'),
        },
    },
    lenders: {
        model: 'LoanProvider', search: ['name'], sort: 'sourceRetrievedAt', status: 'published',
        projection: {
            title: title('$name', '$providerType'), retrieval: dateValue('$sourceRetrievedAt'), sourceScope: boundedStringValue('$sourceScope', 40),
            sources: [source('Lender identity source', '$sourceUrl')], notePresent: present('$sourceNote'),
        },
    },
};

export function buildSourceFreshnessPipeline(family: SourceFamily, query: FreshnessQuery, now: Date): PipelineStage[] {
    const spec = specs[family.key];
    const predicates: Record<string, unknown>[] = [{ status: spec.status, isDeleted: { $ne: true } }];
    const today = indiaDayStart(now);
    if (family.key === 'exam-dates') predicates.push({ $or: [{ startDate: { $gte: today } }, { endDate: { $gte: today } }, { startDate: { $not: { $type: 'date' } } }] });
    if (family.key === 'scholarships') predicates.push({ $or: [{ applicationDeadline: { $gte: today } }, { applicationDeadline: { $not: { $type: 'date' } } }] });
    if (query.q) {
        const regex = new RegExp(escapeRegex(query.q.slice(0, 80)), 'i');
        predicates.push({ $or: spec.search.map(field => ({ [field]: regex })) });
    }
    return [
        { $match: { $and: predicates } },
        { $sort: { [spec.sort]: 1, _id: 1 } },
        { $limit: SOURCE_SCAN_LIMIT + 1 },
        { $project: { _id: 1, status: 1, ...spec.projection } },
    ];
}
export interface FreshnessReport {
    inspected: number; truncated: boolean;
    counts: { review: number; overdue: number; undated: number; 'no-gaps': number; all: number };
    matches: number; rows: FreshnessRow[];
}

/** One authorized bounded family read. Counts describe inspected rows only, not a global inventory. */
export async function getSourceFreshness(actor: Pick<SessionActor, 'roles' | 'permissions'>, query: FreshnessQuery, now = new Date()): Promise<FreshnessReport | null> {
    const family = permittedSourceFamilies(actor).find(item => item.key === query.family);
    if (!family) throw new AuthorizationError();
    try {
        await connectToDatabase();
        const model = mongoose.models[specs[family.key].model];
        if (!model) throw new Error('Model unavailable');
        const raw = await model.aggregate<RawFreshnessRecord>(buildSourceFreshnessPipeline(family, query, now)).option({ maxTimeMS: 4000, allowDiskUse: false }).exec();
        const rows = raw.slice(0, SOURCE_SCAN_LIMIT).map(row => classifyFreshness(family, row, now));
        const filtered = filterFreshnessRows(rows, query.filter);
        const start = (Math.max(1, Math.min(SOURCE_SCAN_LIMIT / SOURCE_PAGE_SIZE, query.page)) - 1) * SOURCE_PAGE_SIZE;
        return {
            inspected: rows.length, truncated: raw.length > SOURCE_SCAN_LIMIT,
            counts: { review: rows.filter(row => row.gaps.length > 0).length, overdue: rows.filter(row => row.overdue).length,
                undated: rows.filter(row => row.undated).length, 'no-gaps': rows.filter(row => !row.gaps.length).length, all: rows.length },
            matches: filtered.length, rows: filtered.slice(start, start + SOURCE_PAGE_SIZE),
        };
    } catch { return null; }
}
