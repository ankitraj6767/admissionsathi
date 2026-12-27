import 'server-only';
import { Types, type FilterQuery } from 'mongoose';
import {
    Cutoff,
    PredictionSession,
    Predictor,
    PredictorDataset,
    type CutoffDoc,
    type PredictionSessionDoc,
    type PredictorDatasetDoc,
    type PredictorDoc,
} from '@/db/models/predictor.model';
import { College, type CollegeDoc } from '@/db/models/college.model';
import { Lead } from '@/db/models/lead.model';
import { connectToDatabase } from '@/db/connect';
import { ConflictError } from '@/lib/action-helpers';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { DEMO_CUTOFF_DATASET_FINGERPRINT, PUBLIC_COLLEGE_FILTER } from '@/config/demo-catalog';
import {
    distinctLean,
    findLean,
    findOneLean,
    listSlugRows,
    paginate,
    type SlugRow,
} from './base.repository';
import { predictionAccessFilter, type PredictionSessionAccess } from '@/lib/prediction-session-access';
import { canonicalHistorySlug } from '@/lib/prediction-history';
import type { Paginated } from '@/types/common';

const PUBLISHED = { status: 'published' as const };

/** Published, indexable and not soft-deleted — what the sitemap may advertise. */
const SITEMAP_FILTER = {
    status: 'published',
    isDeleted: { $ne: true },
    'seo.noIndex': { $ne: true },
} as const;

export async function listPredictors(options?: {
    homepageOnly?: boolean;
    limit?: number;
    slugs?: string[];
}): Promise<PredictorDoc[]> {
    const filter: FilterQuery<PredictorDoc> = { ...PUBLISHED };
    if (options?.homepageOnly) filter.showOnHomepage = true;
    if (options?.slugs?.length) filter.slug = { $in: options.slugs };

    return findLean<PredictorDoc>(Predictor, filter, {
        sort: { displayOrder: 1 },
        limit: options?.limit ?? 24,
        projection: {
            name: 1,
            slug: 1,
            subtitle: 1,
            description: 1,
            icon: 1,
            themeColor: 1,
            ctaLabel: 1,
            examShortName: 1,
            metric: 1,
            usageCount: 1,
        },
    });
}

/** The same published, ordered catalogue as listPredictors, with only search result fields. */
export function listPredictorSearchCandidates(): Promise<
    Pick<PredictorDoc, '_id' | 'name' | 'slug' | 'subtitle' | 'examShortName'>[]
> {
    return findLean<PredictorDoc>(
        Predictor,
        { ...PUBLISHED },
        {
            sort: { displayOrder: 1 },
            limit: 24,
            projection: { _id: 1, name: 1, slug: 1, subtitle: 1, examShortName: 1 },
        },
    );
}

export async function getPredictorBySlug(slug: string): Promise<PredictorDoc | null> {
    return findOneLean<PredictorDoc>(Predictor, { slug, status: 'published' });
}

export async function getPredictorById(id: string): Promise<PredictorDoc | null> {
    return findOneLean<PredictorDoc>(Predictor, { _id: id });
}

export async function listDatasets(predictorId: string): Promise<PredictorDatasetDoc[]> {
    return findLean<PredictorDatasetDoc>(
        PredictorDataset,
        { predictor: predictorId },
        { sort: { version: -1 }, limit: 50 },
    );
}

export async function getActiveDataset(predictorId: string): Promise<PredictorDatasetDoc | null> {
    return findOneLean<PredictorDatasetDoc>(PredictorDataset, {
        predictor: predictorId,
        state: 'published',
        $nor: [DEMO_CUTOFF_DATASET_FINGERPRINT],
    });
}

/** A private run must never interpret a database outage as a missing predictor. */
export async function getPredictorForRunBySlug(slug: string): Promise<PredictorDoc | null> {
    await connectToDatabase();
    return Predictor.findOne({ slug, status: 'published', isDeleted: { $ne: true } })
        .maxTimeMS(8_000).lean<PredictorDoc>().exec();
}

/** Strict single published non-demo snapshot for this run. Ambiguous or
 * in-transition publication is not a trustworthy prediction dataset. */
export async function getActiveDatasetForRun(predictorId: string, activeDatasetId?: string): Promise<Pick<PredictorDatasetDoc, '_id' | 'version' | 'year'> | null> {
    await connectToDatabase();
    const rows = await PredictorDataset.find({
        predictor: predictorId, state: 'published', $nor: [DEMO_CUTOFF_DATASET_FINGERPRINT],
    }, { _id: 1, version: 1, year: 1 }).limit(2).maxTimeMS(8_000).lean<Pick<PredictorDatasetDoc, '_id' | 'version' | 'year'>[]>().exec();
    if (rows.length !== 1) return null;
    return !activeDatasetId || String(rows[0]._id) === activeDatasetId ? rows[0] : null;
}

export interface CutoffQuery {
    predictorId: string;
    datasetId: string;
    datasetVersion: number;
    datasetYear: number;
    metric: 'rank' | 'percentile' | 'score';
    value: number;
    category?: string;
    quota?: string;
    gender?: string;
    round?: number;
    branchNames?: string[];
    stateNames?: string[];
    collegeType?: string;
    /** How far beyond the user's metric to include (rule configurable). */
    toleranceFactor: number;
    limit?: number;
}

/**
 * Fetches candidate cut-off rows for a prediction run.
 * Bounded by `limit` and always filtered to the published dataset.
 */
export async function findCutoffCandidates(query: CutoffQuery): Promise<CutoffDoc[] | null> {
    await connectToDatabase();
    const snapshotFilter = {
        _id: query.datasetId, predictor: query.predictorId, state: 'published', version: query.datasetVersion, year: query.datasetYear,
        $nor: [DEMO_CUTOFF_DATASET_FINGERPRINT],
    };
    if (!await PredictorDataset.exists(snapshotFilter).maxTimeMS(8_000).exec()) return null;
    const filter: FilterQuery<CutoffDoc> = {
        predictor: query.predictorId,
        dataset: query.datasetId,
        isPublished: true,
    };

    if (query.category) filter.category = query.category;
    if (query.quota) filter.quota = query.quota;
    if (query.gender) filter.$or = [{ gender: query.gender }, { gender: { $in: [null, ''] } }];
    if (query.round) filter.round = { $lte: query.round };
    if (query.branchNames?.length) filter.branchName = { $in: query.branchNames };
    if (query.stateNames?.length) filter.stateName = { $in: query.stateNames };
    if (query.collegeType) filter.collegeType = query.collegeType;

    if (query.metric === 'rank') {
        // include colleges whose closing rank is at least the user's rank / tolerance
        filter.closingRank = { $gte: Math.floor(query.value / query.toleranceFactor) };
    } else if (query.metric === 'percentile') {
        filter.closingPercentile = { $lte: query.value * query.toleranceFactor };
    } else {
        filter.closingScore = { $lte: query.value * query.toleranceFactor };
    }

    const sort: Record<string, 1 | -1> =
        query.metric === 'rank' ? { closingRank: 1 } : { closingPercentile: -1 };

    const rows = await Cutoff.find(filter).sort(sort)
        .limit(Math.max(1, Math.min(400, Number.isFinite(query.limit) ? Math.floor(query.limit!) : 200)))
        .maxTimeMS(8_000).lean<CutoffDoc[]>().exec();
    // Do not report stale/rolled-back candidates or confuse a disappeared
    // snapshot with a legitimate no-match run. Never switch datasets here.
    if (!await PredictorDataset.exists(snapshotFilter).maxTimeMS(8_000).exec()) return null;
    if (!rows.length && !await Cutoff.exists({ predictor: query.predictorId, dataset: query.datasetId, isPublished: true }).maxTimeMS(8_000).exec()) return null;
    return rows;
}

export async function listCutoffsForCollege(
    collegeSlug: string,
    limit = 200,
): Promise<CutoffDoc[]> {
    const datasets = await distinctLean<PredictorDatasetDoc, unknown>(PredictorDataset, '_id', {
        state: 'published', $nor: [DEMO_CUTOFF_DATASET_FINGERPRINT],
    });
    if (!datasets.length) return [];
    return findLean<CutoffDoc>(
        Cutoff,
        { collegeSlug, isPublished: true, dataset: { $in: datasets } },
        {
            sort: { year: -1, round: 1, closingRank: 1 },
            limit,
            projection: {
                examShortName: 1, branchName: 1, year: 1, round: 1, category: 1,
                quota: 1, closingRank: 1, closingPercentile: 1, seats: 1,
            },
        },
    );
}

export async function paginateCutoffs(args: {
    predictorId?: string;
    datasetId?: string;
    page?: number;
    pageSize?: number;
}): Promise<Paginated<CutoffDoc>> {
    const filter: FilterQuery<CutoffDoc> = {};
    if (args.predictorId) filter.predictor = args.predictorId;
    if (args.datasetId) filter.dataset = args.datasetId;

    return paginate<CutoffDoc>(Cutoff, {
        filter,
        page: args.page,
        pageSize: args.pageSize,
        sort: { closingRank: 1 },
    });
}

export async function incrementPredictorUsage(predictorId: string): Promise<void> {
    await connectToDatabase();
    await Predictor.updateOne({ _id: predictorId }, { $inc: { usageCount: 1 } }).exec();
}

export async function countPredictorSessions(
    filter: FilterQuery<PredictionSessionDoc> = {},
): Promise<number> {
    await connectToDatabase();
    return PredictionSession.countDocuments(filter).exec();
}

export async function countPublishedPredictors(): Promise<number> {
    await connectToDatabase();
    return Predictor.countDocuments(PUBLISHED).exec();
}

/** Indexable predictor slugs for the sitemap. */
export async function listPredictorSitemapSlugs(limit: number): Promise<SlugRow[]> {
    return listSlugRows<PredictorDoc>(Predictor, SITEMAP_FILTER as FilterQuery<PredictorDoc>, {
        limit,
    });
}

/** Raw option values for the predictor form selects, from the published dataset. */
export interface CutoffOptionValues {
    branches: string[];
    states: string[];
    collegeTypes: string[];
    rounds: number[];
}

/**
 * Distinct branch / state / college-type / round values a predictor has cut-offs
 * for. Only published rows, so a staged dataset never leaks into the form.
 */
export async function listCutoffOptionValues(predictorId: string): Promise<CutoffOptionValues> {
    const dataset = await getActiveDataset(predictorId);
    if (!dataset) return { branches: [], states: [], collegeTypes: [], rounds: [] };
    const scope = { predictor: predictorId, dataset: dataset._id, isPublished: true } as FilterQuery<CutoffDoc>;
    const [branches, states, collegeTypes, rounds] = await Promise.all([
        distinctLean<CutoffDoc, string>(Cutoff, 'branchName', scope),
        distinctLean<CutoffDoc, string>(Cutoff, 'stateName', scope),
        distinctLean<CutoffDoc, string>(Cutoff, 'collegeType', scope),
        distinctLean<CutoffDoc, number>(Cutoff, 'round', scope),
    ]);
    return { branches, states, collegeTypes, rounds };
}

/* --------------------------- prediction sessions -------------------------- */

/** Only the small authorized subset used for lead capture, not private inputs/results. */
export async function findPredictionSessionSummary(
    id: string, access: PredictionSessionAccess,
): Promise<Pick<PredictionSessionDoc, '_id' | 'predictorSlug' | 'resultCount'> | null> {
    return findOneLean<PredictionSessionDoc>(
        PredictionSession, predictionAccessFilter(id, access) as FilterQuery<PredictionSessionDoc>,
        { projection: { predictorSlug: 1, resultCount: 1 } },
    );
}

/** Stores a completed run, with authenticated ownership or guest proof fixed at creation. */
export async function createPredictionSession(
    values: Record<string, unknown>,
): Promise<PredictionSessionDoc> {
    await connectToDatabase();
    const created = await PredictionSession.create(values);
    return created.toObject() as PredictionSessionDoc;
}

const historyText = (field: string, max: number) => ({
    $cond: [{ $eq: [{ $type: field }, 'string'] }, { $substrCP: [field, 0, max] }, null],
});
const historyNumber = (field: string) => ({
    $cond: [{ $in: [{ $type: field }, ['int', 'long', 'double', 'decimal']] }, field, null],
});
const historyArray = (field: string) => ({ $cond: [{ $isArray: field }, field, []] });
const historyTextList = (field: string, max: number) => ({
    $map: { input: { $slice: [historyArray(field), 10] }, as: 'entry', in: historyText('$$entry', max) },
});
const historyObjectId = (field: string) => ({ $cond: [{ $eq: [{ $type: field }, 'objectId'] }, field, null] });
interface HistoryRawResult {
    college?: Types.ObjectId; collegeName?: string; branchName?: string; band?: string;
    previousClosing?: number; category?: string; quota?: string; round?: number;
}
interface HistoryRawRow {
    _id: Types.ObjectId; predictor?: Types.ObjectId; predictorSlug?: string;
    datasetVersion?: number; datasetYear?: number; metricKind?: string; resultCount?: number;
    inputs?: Record<string, unknown>; results: HistoryRawResult[]; storedResultRows: number; createdAt?: Date;
}

/** Strict owner-only bounded mixed-field projection. Historical labels stay
 * historical; only exact current published IDs grant a navigable link. */
export async function listPredictionSessionsForUser(userId: string, limit = 20) {
    if (!/^[a-f0-9]{24}$/i.test(userId)) throw new Error('Prediction history unavailable');
    await connectToDatabase();
    const rows = await PredictionSession.aggregate<HistoryRawRow>([
        { $match: { user: new Types.ObjectId(userId) } },
        { $sort: { createdAt: -1, _id: -1 } },
        { $limit: Math.max(1, Math.min(30, Number.isFinite(limit) ? Math.floor(limit) : 20)) },
        { $project: {
            _id: 1, predictor: historyObjectId('$predictor'), predictorSlug: historyText('$predictorSlug', 140),
            createdAt: { $cond: [{ $eq: [{ $type: '$createdAt' }, 'date'] }, '$createdAt', null] }, datasetVersion: historyNumber('$datasetVersion'), datasetYear: historyNumber('$datasetYear'),
            metricKind: historyText('$metricKind', 20), resultCount: historyNumber('$resultCount'),
            inputs: {
                metricValue: historyNumber('$inputs.metricValue'), category: historyText('$inputs.category', 80),
                gender: historyText('$inputs.gender', 40), homeState: historyText('$inputs.homeState', 120),
                quota: historyText('$inputs.quota', 80), round: historyNumber('$inputs.round'),
                branches: historyTextList('$inputs.branches', 200), preferredStates: historyTextList('$inputs.preferredStates', 120),
                collegeType: historyText('$inputs.collegeType', 60),
            },
            storedResultRows: { $size: historyArray('$results') },
            results: { $map: { input: { $slice: [historyArray('$results'), 8] }, as: 'result', in: {
                college: historyObjectId('$$result.college'),
                collegeName: historyText('$$result.collegeName', 240), branchName: historyText('$$result.branchName', 240),
                band: historyText('$$result.band', 40), previousClosing: historyNumber('$$result.previousClosing'),
                category: historyText('$$result.category', 80), quota: historyText('$$result.quota', 80), round: historyNumber('$$result.round'),
            } } },
        } },
    ]).option({ maxTimeMS: 8_000 }).exec();
    const predictorIds = rows.flatMap(row => row.predictor ? [row.predictor] : []);
    const collegeIds = rows.flatMap(row => row.results.flatMap(result => result.college ? [result.college] : []));
    const [predictors, colleges] = await Promise.all([
        predictorIds.length ? Predictor.find({ _id: { $in: predictorIds }, status: 'published', isDeleted: { $ne: true } }, { _id: 1, slug: 1 })
            .limit(predictorIds.length).maxTimeMS(8_000).lean<Pick<PredictorDoc, '_id' | 'slug'>[]>().exec() : [],
        collegeIds.length ? College.find({ _id: { $in: collegeIds }, ...PUBLIC_COLLEGE_FILTER, isDeleted: { $ne: true } }, { _id: 1, slug: 1 })
            .limit(collegeIds.length).maxTimeMS(8_000).lean<Pick<CollegeDoc, '_id' | 'slug'>[]>().exec() : [],
    ]);
    const predictorSlugs = new Map(predictors.map(row => [String(row._id), row.slug]));
    const collegeSlugs = new Map(colleges.map(row => [String(row._id), row.slug]));
    return rows.map(row => {
        const predictorSlug = predictorSlugs.get(String(row.predictor));
        return {
            _id: row._id, predictorSlug: canonicalHistorySlug(row.predictorSlug) ? row.predictorSlug : '', currentPredictorSlug: canonicalHistorySlug(predictorSlug) ? predictorSlug : undefined,
            createdAt: row.createdAt, datasetVersion: row.datasetVersion, datasetYear: row.datasetYear, metricKind: row.metricKind,
            resultCount: row.resultCount, storedResultRows: row.storedResultRows, inputs: row.inputs,
            results: row.results.map(result => {
                const slug = collegeSlugs.get(String(result.college));
                return { collegeName: result.collegeName, branchName: result.branchName, band: result.band, previousClosing: result.previousClosing,
                    category: result.category, quota: result.quota, round: result.round,
                    currentCollegeSlug: canonicalHistorySlug(slug) ? slug : undefined };
            }),
        };
    });
}

/** Exactly one contact binding can reserve a session; same-contact retries
 * reuse the binding, while different-contact races and old linked sessions fail. */
export async function reservePredictionLeadCapture(
    sessionId: string, access: PredictionSessionAccess, captureKey: string,
): Promise<boolean> {
    await connectToDatabase();
    const result = await PredictionSession.updateOne({
        ...predictionAccessFilter(sessionId, access),
        resultCount: { $gt: 0 },
        $or: [
            { leadCaptureKey: captureKey },
            { leadCaptureKey: { $exists: false }, leadCaptured: { $ne: true }, lead: { $exists: false } },
        ],
    }, { $set: { leadCaptureKey: captureKey } }).exec();
    return result.matchedCount === 1;
}

/** Compare-and-set: authorized session, same reservation and no competing lead.
 * Never attach a lead to another user's run or overwrite a previous capture. */
export async function attachLeadToPredictionSession(
    sessionId: string, access: PredictionSessionAccess, captureKey: string, leadId: string,
): Promise<boolean> {
    await connectToDatabase();
    // The CRM row must also belong to this exact session/contact binding.
    // A caller cannot link an unrelated lead even with a valid reservation.
    const leadMatches = await Lead.exists({
        _id: leadId, predictionSession: sessionId, idempotencyKey: captureKey,
        ...(access.kind === 'owner' ? { user: access.userId } : { user: { $exists: false } }),
        isDeleted: { $ne: true },
    });
    if (!leadMatches) return false;
    const result = await PredictionSession.updateOne({
        ...predictionAccessFilter(sessionId, access),
        resultCount: { $gt: 0 },
        leadCaptureKey: captureKey,
        $or: [{ lead: { $exists: false } }, { lead: leadId }],
    }, { $set: { leadCaptured: true, lead: leadId } }).exec();
    return result.matchedCount === 1;
}

/* --------------------------- cut-off dataset admin ------------------------ */

/**
 * College names that already exist, used by the CSV import preview to report
 * which rows will not link to a College document.
 */
export async function findExistingCollegeNames(names: string[]): Promise<string[]> {
    if (names.length === 0) return [];
    const rows = await findLean<CollegeDoc>(
        College,
        { name: { $in: names } },
        { projection: { name: 1 }, limit: 500, sort: { name: 1 } },
    );
    return rows.map((row) => row.name);
}

export type CollegeImportRow = Pick<
    CollegeDoc,
    '_id' | 'name' | 'slug' | 'cityName' | 'stateName' | 'ownership' | 'feeRange' | 'ranking'
>;

/**
 * Every college keyed by name, for the import's name → college join.
 * Deliberately unbounded: a cut-off file may reference any college, and a capped
 * read would silently drop the link for colleges past the cap.
 */
export async function listCollegeImportIndex(): Promise<CollegeImportRow[]> {
    await connectToDatabase();
    return College.find({})
        .select('name slug _id cityName stateName ownership feeRange ranking')
        .lean<CollegeImportRow[]>()
        .exec();
}

/** Highest existing version for a predictor, or 0 when it has no datasets yet. */
export async function findLatestDatasetVersion(predictorId: string): Promise<number> {
    await connectToDatabase();
    const latest = await PredictorDataset.findOne({ predictor: predictorId })
        .sort({ version: -1 })
        .select('version')
        .lean<{ version: number }>()
        .exec();
    return latest?.version ?? 0;
}

export async function createPredictorDataset(
    values: Record<string, unknown>,
): Promise<PredictorDatasetDoc> {
    await connectToDatabase();
    const created = await PredictorDataset.create(values);
    return created.toObject() as PredictorDatasetDoc;
}

export async function findDatasetById(id: string): Promise<PredictorDatasetDoc | null> {
    return findOneLean<PredictorDatasetDoc>(PredictorDataset, { _id: id });
}

/** Rows are already validated. An unexpected insert failure may leave a
 * partial draft, but must never turn that draft into a validated dataset. */
export async function insertCutoffRows(rows: Record<string, unknown>[]): Promise<number> {
    if (rows.length === 0) return 0;
    await connectToDatabase();
    const inserted = await Cutoff.insertMany(rows, { ordered: true });
    return inserted.length;
}

/** Strict actual count and identity/year match; do not infer success from a
 * graceful public-read fallback. Includes malformed dataset references matched
 * by ordinary query equality but rejects them in the exact identity count. */
export async function getDatasetRowIntegrity(dataset: Pick<PredictorDatasetDoc, '_id' | 'predictor' | 'year'>): Promise<{ total: number; matching: number }> {
    await connectToDatabase();
    const [result] = await Cutoff.aggregate<{ total: number; matching: number }>([
        { $match: { dataset: dataset._id } },
        { $group: {
            _id: null, total: { $sum: 1 },
            matching: { $sum: { $cond: [{ $and: [
                { $eq: ['$dataset', dataset._id] }, { $eq: ['$predictor', dataset.predictor] }, { $eq: ['$year', dataset.year] },
            ] }, 1, 0] } },
        } },
    ]).option({ maxTimeMS: 8_000 }).exec();
    return { total: result?.total ?? 0, matching: result?.matching ?? 0 };
}

export async function updateDatasetCounts(
    datasetId: string,
    counts: {
        rowCount: number;
        validRowCount: number;
        invalidRowCount: number;
        validationErrors: { row: number; message: string }[];
    },
): Promise<void> {
    await connectToDatabase();
    // Publish cannot act on an in-progress draft. Counts and state become
    // visible together only after the caller confirms actual inserted rows.
    const result = await PredictorDataset.updateOne(
        { _id: datasetId, state: 'draft' },
        { $set: { ...counts, state: counts.validRowCount > 0 ? 'validated' : 'draft' } },
        { runValidators: true },
    ).exec();
    if (!result.acknowledged || result.matchedCount !== 1) throw new ConflictError('Import draft changed or disappeared before finalization. Review the dataset before retrying.');
}

export async function updateDatasetState(
    datasetId: string,
    values: Record<string, unknown>,
): Promise<void> {
    await connectToDatabase();
    await PredictorDataset.updateOne({ _id: datasetId }, { $set: values }).exec();
}

/** Only one dataset per predictor may be published at a time. */
export async function rollBackOtherPublishedDatasets(
    predictorId: string,
    exceptDatasetId: string,
): Promise<void> {
    await connectToDatabase();
    await PredictorDataset.updateMany(
        { predictor: predictorId, _id: { $ne: exceptDatasetId }, state: 'published' },
        { $set: { state: 'rolled_back' } },
    ).exec();
}

/** The version to fall back on when the live dataset is rolled back. */
export async function findLatestRolledBackDataset(
    predictorId: string,
    exceptDatasetId: string,
): Promise<PredictorDatasetDoc | null> {
    await connectToDatabase();
    return PredictorDataset.findOne({
        predictor: predictorId,
        _id: { $ne: exceptDatasetId },
        state: 'rolled_back',
    })
        .sort({ version: -1 })
        .lean<PredictorDatasetDoc>()
        .exec();
}

export async function setCutoffPublishedForPredictor(
    predictorId: string,
    isPublished: boolean,
): Promise<void> {
    await connectToDatabase();
    await Cutoff.updateMany({ predictor: predictorId }, { $set: { isPublished } }).exec();
}

export async function setCutoffPublishedForDataset(
    datasetId: string,
    isPublished: boolean,
): Promise<void> {
    await connectToDatabase();
    await Cutoff.updateMany({ dataset: datasetId }, { $set: { isPublished } }).exec();
}

export async function setPredictorActiveDataset(
    predictorId: string,
    datasetId: string,
): Promise<void> {
    await connectToDatabase();
    await Predictor.updateOne({ _id: predictorId }, { $set: { activeDataset: datasetId } }).exec();
}

export async function deleteCutoffsForDataset(datasetId: string): Promise<void> {
    await connectToDatabase();
    await Cutoff.deleteMany({ dataset: datasetId }).exec();
}

export async function deletePredictorDataset(datasetId: string): Promise<void> {
    await connectToDatabase();
    await PredictorDataset.deleteOne({ _id: datasetId }).exec();
}

/** Minimal predictor picker rows for the authorized cutoff import screen. */
export async function listPredictorOptions(limit = 60): Promise<Pick<PredictorDoc, '_id' | 'name'>[]> {
    return findLean<PredictorDoc>(
        Predictor,
        { isDeleted: { $ne: true } },
        { sort: { displayOrder: 1 }, limit, projection: { _id: 1, name: 1 } },
    );
}

type RecentDatasetSummary = Pick<PredictorDatasetDoc,
    '_id' | 'name' | 'version' | 'year' | 'state' | 'rowCount' | 'validRowCount' | 'invalidRowCount' | 'publishedAt' | 'createdAt'
> & { predictor: Pick<PredictorDoc, '_id' | 'name'> | null };

/** The version history shows only the flat table summary. Do not fetch import
 * diagnostics (up to 200 validation errors), source notes, column mappings,
 * source filenames or actor IDs only to discard them during serialization. */
export async function listRecentDatasets(limit = 60): Promise<RecentDatasetSummary[]> {
    try {
        return await withHealthyReads(async () => {
            const rows = await findLean<PredictorDatasetDoc>(
                PredictorDataset,
                {},
                {
                    sort: { createdAt: -1 },
                    limit,
                    projection: {
                        _id: 1, predictor: 1, name: 1, version: 1, year: 1, state: 1,
                        rowCount: 1, validRowCount: 1, invalidRowCount: 1, publishedAt: 1, createdAt: 1,
                    },
                },
            );
            // Mongoose scalar populate can collapse a malformed array-valued
            // stored reference to its first parent. Inspect the original BSON
            // scalar before resolving a name; never guess from an array/string.
            const parentIds = new Map<string, Types.ObjectId>();
            for (const row of rows) {
                if (row.predictor instanceof Types.ObjectId) parentIds.set(row.predictor.toHexString(), row.predictor);
            }
            const parents = parentIds.size ? await findLean<PredictorDoc>(Predictor, {
                _id: { $in: [...parentIds.values()] }, isDeleted: { $ne: true },
            }, {
                limit: parentIds.size,
                sort: { _id: 1 },
                projection: { _id: 1, name: 1 },
            }) : [];
            const byId = new Map(parents.map(parent => [String(parent._id), { _id: parent._id, name: parent.name }]));
            return rows.map(row => ({
                ...row,
                predictor: row.predictor instanceof Types.ObjectId ? byId.get(row.predictor.toHexString()) ?? null : null,
            }));
        });
    } catch (error) {
        // Preserve the previous one-query-plus-populate graceful fallback on
        // a handled read failure; not a misleading partial table.
        if (error instanceof UncacheableRead) return [];
        throw error;
    }
}
