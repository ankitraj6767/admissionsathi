import 'server-only';
import type { PipelineStage } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { College, CollegeCourse, Ranking } from '@/db/models/college.model';
import { ExamDate } from '@/db/models/exam.model';
import { Scholarship } from '@/db/models/finance.model';
import { DEMO_COLLEGE_SLUGS } from '@/config/demo-catalog';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { AUTHORITY_REFERENCE_PATTERN, IP_WEBSITE_PATTERN, PLACEHOLDER_WEBSITE_PATTERN, WEBSITE_CANDIDATE_PATTERN } from '@/lib/catalogue-quality';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { escapeRegex } from '@/lib/utils';
import type { Permission } from '@/config/permissions';

type Expr = Record<string, unknown>;
const stringValue = (field: string): Expr => ({ $trim: { input: { $convert: { input: field, to: 'string', onError: '', onNull: '' } } } });
const text = (field: string): Expr => ({ $ne: [stringValue(field), ''] });
const regex = (field: string, pattern: RegExp): Expr => ({ $regexMatch: { input: stringValue(field), regex: pattern } });
const not = (expression: Expr): Expr => ({ $not: [expression] });
const and = (...expressions: Expr[]): Expr => ({ $and: expressions });
const or = (...expressions: Expr[]): Expr => ({ $or: expressions });
const equal = (field: string, value: unknown): Expr => ({ $eq: [field, value] });
// Date stored as a BSON date on ranking, scholarship and calendar rows.
const recordedDate = (field: string, now: Date): Expr => and({ $eq: [{ $type: field }, 'date'] }, { $lte: [field, now] });
const day = (field: string, now: Date): Expr => and(
    regex(field, /^\d{4}-\d{2}-\d{2}$/),
    { $lte: [stringValue(field), new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10)] },
    { $ne: [{ $convert: { input: field, to: 'date', onError: null, onNull: null } }, null] },
);
const candidateUrl = (field: string): Expr => and(
    regex(field, WEBSITE_CANDIDATE_PATTERN),
    not(regex(field, PLACEHOLDER_WEBSITE_PATTERN)),
    not(regex(field, IP_WEBSITE_PATTERN)),
);
const array = (field: string): Expr => ({ $cond: [{ $isArray: field }, field, []] });
const size = (field: string): Expr => ({ $size: array(field) });
const number = (field: string): Expr => and({ $isNumber: field }, { $gte: [field, 0] });
const label = (...fields: string[]): Expr => ({ $concat: fields.flatMap((field, index) => index ? [' · ', stringValue(field)] : [stringValue(field)]) });

type Gap = { label: string; expression: Expr };
type Resource = {
    key: string; title: string; scope: string; model: typeof College | typeof CollegeCourse | typeof Ranking | typeof ExamDate | typeof Scholarship;
    permission: Permission; href: string; editorHref: string;
    status: 'active' | 'published'; label: Expr; gaps: Record<string, Gap>;
};
const gap = (label: string, expression: Expr): Gap => ({ label, expression });

function datedClaimGaps(now: Date): Record<string, Gap> {
    return {
        missingSource: gap('Source URL missing or not a public HTTPS candidate', not(candidateUrl('$sourceUrl'))),
        missingDate: gap('Retrieval date missing or future-dated', not(recordedDate('$sourceRetrievedAt', now))),
        missingNote: gap('Source note missing', not(text('$sourceNote'))),
    };
}

function resources(now: Date): Resource[] {
    const feeScheduleCandidate = {
        $anyElementTrue: [{ $map: {
            input: array('$feeEvidence'), as: 'schedule',
            in: and(candidateUrl('$$schedule.sourceUrl'), day('$$schedule.retrievedOn', now), text('$$schedule.academicCycle'),
                { $gt: [size('$$schedule.fees'), 0] }),
        } }],
    };
    return [
        {
            key: 'institutions', title: 'Institution identities', scope: 'Published, non-deleted college records',
            model: College, permission: 'college.read', status: 'published',
            href: '/admin/catalogue-quality?scope=published&filter=needs-review', editorHref: '/admin/colleges/',
            label: label('$name', '$cityName'),
            gaps: {
                missingSource: gap('Identity source note missing', not(text('$dataSourceNote'))),
                missingAuthority: gap('No recognised authority reference in note', not(regex('$dataSourceNote', AUTHORITY_REFERENCE_PATTERN))),
                missingWebsite: gap('Institution website missing or not a public HTTPS candidate', not(candidateUrl('$contact.website'))),
                missingLocation: gap('City or state name missing', or(not(text('$cityName')), not(text('$stateName')))),
                sampleMarked: gap('Exact original demonstration identity + notice', and({ $in: ['$slug', DEMO_COLLEGE_SLUGS] }, equal('$dataSourceNote', DEMO_DATA_NOTICE))),
            },
        },
        {
            key: 'programmes', title: 'Programme and fee evidence', scope: 'Active programme rows (not a count of distinct colleges)',
            model: CollegeCourse, permission: 'college.read', status: 'active',
            href: '/admin/programmes', editorHref: '/admin/programmes/',
            label: label('$collegeName', '$courseName'),
            gaps: {
                missingProgrammeSource: gap('Programme or admissions link missing / not a public HTTPS candidate', not(and(candidateUrl('$provenance.programmeSourceUrl'), candidateUrl('$provenance.admissionsUrl')))),
                missingProgrammeDate: gap('Programme retrieval day missing / invalid / future', not(day('$provenance.retrievedOn', now))),
                missingFeeEvidence: gap('No fee schedule with source link, retrieval day, cycle and fee facts', not(feeScheduleCandidate)),
                unqualifiedFee: gap('Recorded numeric fee without a source-linked schedule candidate', and(or(number('$annualFee'), number('$totalFee'), number('$hostelFee')), not(feeScheduleCandidate))),
                unknownAdmission: gap('Admission status not recorded (unknown, not closed)', not({ $in: [{ $type: '$admissionOpen' }, ['bool']] })),
            },
        },
        {
            key: 'rankings', title: 'Rankings', scope: 'Active ranking rows',
            model: Ranking, permission: 'college.read', status: 'active', href: '/admin/rankings', editorHref: '/admin/rankings/',
            label: label('$collegeName', '$publisher', '$categoryName'),
            gaps: {
                ...datedClaimGaps(now),
                missingRank: gap('Rank is not a positive number', not(and({ $isNumber: '$rank' }, { $gt: ['$rank', 0] }))),
                sampleMarked: gap('Exact demonstration publisher marker', equal('$publisher', 'NIRF (demonstration data)')),
            },
        },
        {
            key: 'exam-dates', title: 'Exam calendar events', scope: 'Active event rows (includes historical and tentative events)',
            model: ExamDate, permission: 'exam.read', status: 'active',
            href: '/admin/exam-dates', editorHref: '/admin/exam-dates/',
            label: label('$examShortName', '$event'),
            gaps: {
                ...datedClaimGaps(now),
                missingEventDate: gap('No recorded date on non-tentative event', and({ $ne: ['$isTentative', true] }, { $ne: [{ $type: '$startDate' }, 'date'] })),
                invertedDates: gap('End date before start date', and({ $eq: [{ $type: '$startDate' }, 'date'] }, { $eq: [{ $type: '$endDate' }, 'date'] }, { $lt: ['$endDate', '$startDate'] })),
            },
        },
        {
            key: 'scholarships', title: 'Scholarships', scope: 'Published, non-deleted scheme records',
            model: Scholarship, permission: 'scholarship.manage', status: 'published',
            href: '/admin/scholarships', editorHref: '/admin/scholarships/',
            label: label('$name', '$provider'),
            gaps: {
                ...datedClaimGaps(now),
                missingApplicationLink: gap('Application link missing or not a public HTTPS candidate', not(candidateUrl('$applicationUrl'))),
                missingDeadline: gap('No explicit application deadline recorded', { $ne: [{ $type: '$applicationDeadline' }, 'date'] }),
                sampleMarked: gap('Exact demonstration notice + sample application link', and(
                    equal('$applicationUrl', 'https://example.org/apply'),
                    regex('$detailsHtml', new RegExp(escapeRegex(DEMO_DATA_NOTICE))),
                )),
            },
        },
    ];
}

const REVIEW_LIMIT = 6;

export function buildInventoryPipeline(resource: Resource): PipelineStage[] {
    const keys = Object.keys(resource.gaps);
    const flags = Object.fromEntries(Object.entries(resource.gaps).map(([key, value]) => [key, value.expression]));
    return [
        { $match: { status: resource.status, isDeleted: { $ne: true } } },
        { $project: { _id: 1, title: resource.label, flags } },
        { $set: { needsReview: { $or: keys.map((key) => '$flags.' + key) } } },
        { $facet: {
            totals: [
                { $group: {
                    _id: null, total: { $sum: 1 }, needsReview: { $sum: { $cond: ['$needsReview', 1, 0] } },
                    ...Object.fromEntries(keys.map(key => [key, { $sum: { $cond: ['$flags.' + key, 1, 0] } }])),
                } },
                { $project: { _id: 0 } },
            ],
            queue: [
                { $match: { needsReview: true } },
                { $sort: { ...(keys.includes('sampleMarked') ? { 'flags.sampleMarked': -1 as const } : {}), _id: 1 } },
                { $limit: REVIEW_LIMIT },
                { $project: { _id: 1, title: 1, flags: 1 } },
            ],
        } },
    ];
}

type RawSummary = { totals: Record<string, number>[]; queue: { _id: unknown; title: string; flags: Record<string, boolean> }[] };
export interface InventorySection {
    key: string; title: string; scope: string; href: string;
    report: {
        total: number; needsReview: number;
        gaps: { key: string; label: string; count: number }[];
        queue: { id: string; title: string; href: string; flags: string[] }[];
    } | null;
}

/** Independent per-resource guard and failure reporting. No raw source notes, URLs, contact or student records are returned. */
export async function getCatalogueInventory(actor: Pick<SessionActor, 'permissions' | 'roles'>, now = new Date()): Promise<InventorySection[]> {
    if (!isStaff(actor) || !can(actor, 'college.read')) throw new AuthorizationError();
    const allowed = resources(now).filter(resource => can(actor, resource.permission));
    // One read per accessible collection, sequential to protect the small Atlas pool.
    // A failing category never becomes a zero count.
    let connected = true;
    try { await connectToDatabase(); } catch { connected = false; }
    const result: InventorySection[] = [];
    for (const resource of allowed) {
        const base = { key: resource.key, title: resource.title, scope: resource.scope, href: resource.href };
        try {
            if (!connected) throw new Error('Connection unavailable');
            const [data] = await resource.model.aggregate<RawSummary>(buildInventoryPipeline(resource)).option({ maxTimeMS: 3500 }).exec();
            if (!data) throw new Error('No aggregate result');
            const totals = data.totals[0];
            const total = totals?.total ?? 0;
            result.push({ ...base, report: {
                total, needsReview: totals?.needsReview ?? 0,
                gaps: Object.entries(resource.gaps).map(([key, value]) => ({ key, label: value.label, count: totals?.[key] ?? 0 })),
                queue: data.queue.map(row => ({
                    id: String(row._id), title: row.title.slice(0, 300), href: resource.editorHref + encodeURIComponent(String(row._id)),
                    flags: Object.entries(resource.gaps).filter(([key]) => row.flags[key]).map(([, value]) => value.label),
                })),
            } });
        } catch {
            result.push({ ...base, report: null });
        }
    }
    return result;
}
