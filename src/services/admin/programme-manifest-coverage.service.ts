import 'server-only';
import { Types, type PipelineStage } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { College, CollegeCourse } from '@/db/models/college.model';
import { Course, CourseCategory } from '@/db/models/course.model';
import { escapeRegex, slugify } from '@/lib/utils';
import { expectedImportId } from '@/lib/admin/import-review';
import { PROGRAMME_MANIFESTS, requireProgrammeCoverage, programmeCoverageRows, feeCoverageRows, programmeManifestKey,
    type ProgrammeCoverageActor, type ProgrammeCollege, type ProgrammeCourse, type ProgrammeCategory, type ProgrammeRelation, type FeeProjection, type ProgrammeRow, type FeeRow } from '@/lib/admin/programme-manifest-coverage';

const MAX_TIME_MS = 4000;
const COLLEGE_LIMIT = 300, COURSE_LIMIT = 5000, CATEGORY_LIMIT = 300, RELATION_LIMIT = 3000;
const FEE_BYTES_LIMIT = 64_000;
const FEE_RELATION_LIMIT = 150;
const isString = (path: string) => ({ $eq: [{ $type: path }, 'string'] });
const text = (path: string, max: number) => ({ $cond: [isString(path), { $substrCP: [path, 0, max] }, null] });
const long = (path: string, max: number) => ({ $cond: [isString(path), { $gt: [{ $strLenCP: path }, max] }, false] });
const fields = (names: Record<string, number>) => Object.fromEntries(Object.entries(names).map(([key, max]) => [key, text('$' + key, max)]));
const overflow = (names: Record<string, number>) => Object.entries(names).map(([key, max]) => long('$' + key, max));
const isOid = (path: string) => ({ $eq: [{ $type: path }, 'objectId'] });
const oid = (path: string) => ({ $cond: [isOid(path), path, { $cond: [{ $regexMatch: { input: { $cond: [isString(path), path, ''] }, regex: '^[a-fA-F0-9]{24}$' } }, path, null] }] });
const num = (path: string) => ({ $cond: [{ $isNumber: path }, path, null] });
const wrongArray = (path: string) => ({ $not: [{ $in: [{ $type: path }, ['array', 'missing', 'null']] }] });
const array = (path: string) => ({ $cond: [{ $isArray: path }, path, []] });
const validIds = (rows: { _id: unknown }[]) => rows.map(r => String(r._id)).filter(value => /^[a-f0-9]{24}$/i.test(value)).map(value => new Types.ObjectId(value));
const capped = (rows: { oversized?: boolean }[], bound: number) => rows.length > bound || rows.some(row => row.oversized);
const collegeFields = { name: 512, slug: 256, cityName: 512, stateName: 512, status: 32, ownership: 32, dataSourceNote: 2000 };
const courseFields = { name: 512, slug: 256, categoryName: 256, status: 32, level: 80 };
const relationFields = { collegeName: 512, collegeSlug: 256, courseName: 512, specializationName: 512, status: 32, level: 80, durationLabel: 256, studyMode: 80 };
const provenanceFields = { 'provenance.sourceId': 128, 'provenance.programmeSourceUrl': 2000, 'provenance.admissionsUrl': 2000, 'provenance.retrievedOn': 32 };
const categoryFields = { name: 256, slug: 256, status: 32 };
const sortedLimit = (limit: number): PipelineStage[] => [{ $sort: { _id: 1 } }, { $limit: limit + 1 }];

export function programmeCollegeProjection(): PipelineStage[] {
    const rows = PROGRAMME_MANIFESTS?.programmes ?? [];
    const sourceIds = [...new Set(rows.map(row => row.sourceId))];
    const marker = new RegExp('\\((?:' + sourceIds.map(escapeRegex).join('|') + ')\\)');
    return [
        { $match: { $or: [{ name: { $in: [...new Set(rows.map(row => row.institutionName))] } }, { slug: { $in: [...new Set(rows.map(row => slugify(row.institutionName + ' ' + row.city)))] } }, { _id: { $in: sourceIds.map(value => new Types.ObjectId(expectedImportId('college:' + value))) } }, { dataSourceNote: marker }] } },
        ...sortedLimit(COLLEGE_LIMIT),
        { $project: { _id: 1, ...fields(collegeFields), isDeleted: 1, contact: { website: text('$contact.website', 2000) },
            courses: { $map: { input: { $slice: [array('$courses'), 1000] }, as: 'course', in: oid('$$course') } },
            oversized: { $or: [...overflow(collegeFields), long('$contact.website', 2000), wrongArray('$courses'), { $gt: [{ $size: array('$courses') }, 1000] }] } } },
    ];
}
export function programmeCourseProjection(): PipelineStage[] {
    return [...sortedLimit(COURSE_LIMIT), { $project: {
        _id: 1, ...fields(courseFields), isDeleted: 1, category: oid('$category'), legacyReference: { $ne: [{ $type: '$category' }, 'objectId'] }, durationMonths: num('$durationMonths'),
        studyModes: { $map: { input: { $slice: [array('$studyModes'), 20] }, as: 'mode', in: text('$$mode', 80) } },
        oversized: { $or: [...overflow(courseFields), wrongArray('$studyModes'), { $gt: [{ $size: array('$studyModes') }, 20] }] },
    } }];
}
export function programmeRelationProjection(collegeIds: Types.ObjectId[]): PipelineStage[] {
    return [{ $match: { college: { $in: collegeIds.slice(0, COLLEGE_LIMIT).flatMap(id => [id, id.toHexString()]) } } }, ...sortedLimit(RELATION_LIMIT), { $project: {
        _id: 1, ...fields(relationFields), college: oid('$college'), course: oid('$course'), specialization: { $cond: [{ $in: [{ $type: '$specialization' }, ['missing', 'null']] }, null, { $ifNull: [oid('$specialization'), true] }] }, legacyReference: { $or: [{ $ne: [{ $type: '$college' }, 'objectId'] }, { $ne: [{ $type: '$course' }, 'objectId'] }] }, durationMonths: num('$durationMonths'),
        provenance: { sourceId: text('$provenance.sourceId', 128), programmeSourceUrl: text('$provenance.programmeSourceUrl', 2000), admissionsUrl: text('$provenance.admissionsUrl', 2000), retrievedOn: text('$provenance.retrievedOn', 32) },
        oversized: { $or: [...overflow(relationFields), ...overflow(provenanceFields)] },
    } }];
}
export function programmeFeeProjection(relationIds: Types.ObjectId[]): PipelineStage[] {
    const size = { $bsonSize: { v: '$feeEvidence' } };
    return [{ $match: { _id: { $in: relationIds.slice(0, FEE_RELATION_LIMIT) } } }, ...sortedLimit(FEE_RELATION_LIMIT), { $project: {
        _id: 1, feePresent: { $ne: [{ $type: '$feeEvidence' }, 'missing'] },
        feeEvidence: { $cond: [{ $lte: [size, FEE_BYTES_LIMIT] }, '$feeEvidence', '$$REMOVE'] }, oversized: { $gt: [size, FEE_BYTES_LIMIT] },
    } }];
}
export async function getProgrammeManifestCoverage(actor: ProgrammeCoverageActor): Promise<{ programmes: ProgrammeRow[]; fees: FeeRow[] } | null> {
    requireProgrammeCoverage(actor);
    if (!PROGRAMME_MANIFESTS) return null;
    try {
        await connectToDatabase();
        const [colleges, courses, categories] = await Promise.all([
            College.aggregate<ProgrammeCollege>(programmeCollegeProjection()).option({ maxTimeMS: MAX_TIME_MS }).exec(),
            Course.aggregate<ProgrammeCourse>(programmeCourseProjection()).option({ maxTimeMS: MAX_TIME_MS }).exec(),
            CourseCategory.aggregate<ProgrammeCategory>([...sortedLimit(CATEGORY_LIMIT), { $project: { _id: 1, ...fields(categoryFields), oversized: { $or: overflow(categoryFields) } } }]).option({ maxTimeMS: MAX_TIME_MS }).exec(),
        ]);
        if (capped(colleges, COLLEGE_LIMIT) || capped(courses, COURSE_LIMIT) || capped(categories, CATEGORY_LIMIT)) return null;
        const collegeIds = validIds(colleges);
        const relations = collegeIds.length ? await CollegeCourse.aggregate<ProgrammeRelation>(programmeRelationProjection(collegeIds)).option({ maxTimeMS: MAX_TIME_MS }).exec() : [];
        if (capped(relations, RELATION_LIMIT)) return null;
        const snapshot = { colleges, courses, categories, relations };
        const programmes = programmeCoverageRows(snapshot);
        const feeKeys = new Set(PROGRAMME_MANIFESTS.fees.map(row => JSON.stringify([row.sourceId, row.programmeName, row.programmeSourceUrl])));
        const exactIds = Array.from(new Set(programmes.filter(row => row.state === 'stored_exact' && feeKeys.has(programmeManifestKey(row.source))).map(row => row.relationId).filter((id): id is string => Boolean(id))));
        if (exactIds.length > FEE_RELATION_LIMIT) return null;
        const feeRows = exactIds.length ? await CollegeCourse.aggregate<FeeProjection>(programmeFeeProjection(exactIds.map(id => new Types.ObjectId(id)))).option({ maxTimeMS: MAX_TIME_MS }).exec() : [];
        if (capped(feeRows, FEE_RELATION_LIMIT)) return null;
        return { programmes, fees: feeCoverageRows(snapshot, programmes, feeRows) };
    } catch { return null; }
}
