import 'server-only';
import { cache } from 'react';
import type { PredictorDoc, PredictorDatasetDoc } from '@/db/models/predictor.model';
import { ConflictError } from '@/lib/action-helpers';
import { missingCutoffMappings, validateCutoffRows } from '@/lib/cutoff-import-validation';
import {
    attachLeadToPredictionSession,
    countPublishedPredictors,
    createPredictionSession,
    listCutoffOptionValues,
    listPredictionSessionsForUser,
    createPredictorDataset,
    deleteCutoffsForDataset,
    deletePredictorDataset,
    findCutoffCandidates,
    findDatasetById,
    getDatasetRowIntegrity,
    findExistingCollegeNames,
    findLatestDatasetVersion,
    findLatestRolledBackDataset,
    findPredictionSessionSummary,
    reservePredictionLeadCapture,
    getActiveDatasetForRun,
    getPredictorForRunBySlug,
    getPredictorById,
    getPredictorBySlug,
    incrementPredictorUsage,
    insertCutoffRows,
    listCollegeImportIndex,
    listPredictorOptions,
    listPredictors,
    listRecentDatasets,
    rollBackOtherPublishedDatasets,
    setCutoffPublishedForDataset,
    setCutoffPublishedForPredictor,
    setPredictorActiveDataset,
    updateDatasetCounts,
    updateDatasetState,
} from '@/db/repositories/predictor.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { DEMO_DATA_NOTICE, PROBABILITY_BAND_META, type ProbabilityBand } from '@/config/constants';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import { logger } from '@/lib/logger';
import { predictorRunSchema, type PredictorRunInput } from '@/schemas/predictor.schema';
import { recordedDatasetYear, recordedMetricKind } from '@/lib/prediction-history';
import { mintGuestPredictionProof, type PredictionSessionAccess } from '@/lib/prediction-session-access';

export interface PredictionRow {
    collegeName: string;
    collegeSlug?: string;
    branchName: string;
    band: ProbabilityBand;
    bandLabel: string;
    bandTone: string;
    previousClosing?: number;
    /** Legacy stored results may contain this; new runs never generate an uncalibrated future cutoff. */
    expectedClosing?: number;
    category: string;
    quota: string;
    round: number;
    location?: string;
    annualFee?: number;
    nirfRank?: number;
}

export interface PredictionResult {
    sessionId: string;
    /** Present only for guest runs, in client response memory. Never in inputs. */
    guestProof?: string;
    predictor: {
        name: string;
        slug: string;
        metric: 'rank' | 'percentile' | 'score';
        disclaimer: string;
        examShortName?: string;
    };
    inputs: PredictorRunInput;
    datasetYear?: number;
    datasetVersion?: number;
    rows: PredictionRow[];
    summary: Record<ProbabilityBand, number>;
    totalMatched: number;
}

/** Tolerance controls how far beyond the user's metric we still consider a college. */
const TOLERANCE = { rank: 0.55, percentile: 1.08, score: 1.12 } as const;

/**
 * Rule-based relative historical-fit tier, not an admission probability.
 *
 * `ratio` compares the candidate metric with the historical closing metric.
 * For ranks a *lower* value is better, so ratio = userRank / closingRank.
 * For percentile/score a *higher* value is better, so ratio = userValue / closingValue.
 * Bands come from the predictor configuration; they are not calibrated probabilities.
 */
export function resolveBand(
    predictor: Pick<PredictorDoc, 'bandRules' | 'metricDirection'>,
    ratio: number,
): ProbabilityBand {
    const higherIsBetter = predictor.metricDirection === 'higher_is_better';
    const rules = [...(predictor.bandRules ?? [])];

    if (rules.length === 0) {
        // Default grouping thresholds only, not a statistical probability model.
        if (higherIsBetter) {
            if (ratio >= 1.08) return 'very_high';
            if (ratio >= 1.02) return 'high';
            if (ratio >= 0.98) return 'moderate';
            if (ratio >= 0.92) return 'low';
            return 'very_low';
        }
        if (ratio <= 0.7) return 'very_high';
        if (ratio <= 0.9) return 'high';
        if (ratio <= 1.05) return 'moderate';
        if (ratio <= 1.25) return 'low';
        return 'very_low';
    }

    if (higherIsBetter) {
        const sorted = rules
            .filter((r) => r.minRatio !== undefined)
            .sort((a, b) => (b.minRatio ?? 0) - (a.minRatio ?? 0));
        for (const rule of sorted) {
            if (ratio >= (rule.minRatio ?? 0)) return rule.band as ProbabilityBand;
        }
        return 'very_low';
    }

    const sorted = rules
        .filter((r) => r.maxRatio !== undefined)
        .sort((a, b) => (a.maxRatio ?? 0) - (b.maxRatio ?? 0));
    for (const rule of sorted) {
        if (ratio <= (rule.maxRatio ?? Infinity)) return rule.band as ProbabilityBand;
    }
    return 'very_low';
}



export const getPredictorList = cached(
    async (homepageOnly?: boolean) =>
        toPlain(await listPredictors({ homepageOnly: homepageOnly === true, limit: 24 })),
    ['predictor-list'],
    { tags: [CACHE_TAGS.predictors], revalidate: CACHE_TTL.long },
);

const loadPredictor = cached(async (slug: string) => {
    const predictor = await getPredictorBySlug(slug);
    return predictor ? toPlain(predictor) : null;
}, ['predictor-detail'], {
    tags: [CACHE_TAGS.predictors], revalidate: CACHE_TTL.medium,
});

export const getPredictor = cache(async (slug: string) => loadPredictor(slug));

/** Options for the branch / state selects, derived from the published dataset. */
export const getPredictorOptions = cached(
    async (predictorId: string) => {
        const { branches, states, collegeTypes, rounds } =
            await listCutoffOptionValues(predictorId);

        return {
            branches: branches.filter(Boolean).sort().slice(0, 200),
            states: states.filter(Boolean).sort(),
            collegeTypes: collegeTypes.filter(Boolean).sort(),
            rounds: rounds.filter(Boolean).sort((a, b) => a - b),
        };
    },
    ['predictor-options-without-demo-v1'],
    { tags: [CACHE_TAGS.predictors], revalidate: CACHE_TTL.long },
);

export class PredictorMetricInvalidError extends Error {
    constructor(message: string) { super(message); this.name = 'PredictorMetricInvalidError'; }
}

export class PredictorDatasetUnavailableError extends Error {
    constructor() {
        super('Verified historical cut-offs are not available for this predictor yet. Check the official counselling authority for previous closing ranks.');
        this.name = 'PredictorDatasetUnavailableError';
    }
}

/**
 * Runs a prediction.
 * Reads only from the published cut-off dataset; never invents cut-off values.
 */
export async function runPrediction(input: PredictorRunInput, ownerId?: string): Promise<PredictionResult | null> {
    input = predictorRunSchema.parse(input);
    const predictor = await getPredictorForRunBySlug(input.predictorSlug);
    if (!predictor || predictor.isDeleted) return null;
    if (predictor.metric === 'rank' && (!Number.isInteger(input.metricValue) || input.metricValue < 1)) throw new PredictorMetricInvalidError('Enter a positive whole-number rank.');
    if (predictor.metric === 'percentile' && input.metricValue > 100) throw new PredictorMetricInvalidError('Enter a percentile from 0 to 100.');

    const dataset = await getActiveDatasetForRun(String(predictor._id), predictor.activeDataset ? String(predictor.activeDataset) : undefined);
    // No matches and no trustworthy dataset are different outcomes. Never
    // create a prediction/lead session from a known demonstration dataset.
    if (!dataset || recordedDatasetYear(dataset.year) === undefined || !Number.isInteger(dataset.version) || dataset.version < 1
        || !recordedMetricKind(predictor.metric)) throw new PredictorDatasetUnavailableError();

    const candidates = await findCutoffCandidates({
        predictorId: String(predictor._id),
        datasetId: String(dataset._id), datasetVersion: dataset.version, datasetYear: dataset.year,
        metric: predictor.metric,
        value: input.metricValue,
        category: input.category,
        quota: input.quota,
        gender: undefined,
        round: input.round,
        branchNames: input.branches.length ? input.branches : undefined,
        stateNames: input.preferredStates.length ? input.preferredStates : undefined,
        collegeType: input.collegeType || undefined,
        toleranceFactor: TOLERANCE[predictor.metric],
        limit: 400,
    });

    if (!candidates) throw new PredictorDatasetUnavailableError();
    const seen = new Set<string>();
    const historyCollegeIds = new Map<PredictionRow, (typeof candidates)[number]['college']>();
    const rows: PredictionRow[] = [];

    for (const cut of candidates) {
        const key = `${cut.collegeSlug ?? cut.collegeName}|${cut.branchName}|${cut.category}|${cut.quota}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const closing =
            predictor.metric === 'rank'
                ? cut.closingRank
                : predictor.metric === 'percentile'
                    ? cut.closingPercentile
                    : cut.closingScore;

        if (!closing || closing <= 0) continue;

        const ratio =
            predictor.metricDirection === 'higher_is_better'
                ? input.metricValue / closing
                : input.metricValue / closing;

        const band = resolveBand(predictor, ratio);
        const meta = PROBABILITY_BAND_META[band];

        const row: PredictionRow = {
            collegeName: cut.collegeName,
            collegeSlug: cut.collegeSlug,
            branchName: cut.branchName,
            band,
            bandLabel: meta.label,
            bandTone: meta.tone,
            previousClosing: closing,
            category: cut.category,
            quota: cut.quota,
            round: cut.round,
            location: [cut.cityName, cut.stateName].filter(Boolean).join(', '),
            annualFee: cut.annualFee,
            nirfRank: cut.nirfRank,
        };
        rows.push(row);
        if (cut.college) historyCollegeIds.set(row, cut.college);
    }

    const bandOrder: ProbabilityBand[] = ['very_high', 'high', 'moderate', 'low', 'very_low'];
    rows.sort((a, b) => {
        const diff = bandOrder.indexOf(a.band) - bandOrder.indexOf(b.band);
        if (diff !== 0) return diff;
        return (a.nirfRank ?? 999) - (b.nirfRank ?? 999);
    });

    const limited = rows.slice(0, 60);

    const summary = bandOrder.reduce(
        (acc, band) => ({ ...acc, [band]: rows.filter((r) => r.band === band).length }),
        {} as Record<ProbabilityBand, number>,
    );

    // Owner is bound during creation, not via an unscoped post-hoc claim.
    // Re-parse inputs to exclude unexpected properties including any proof.
    const safeInputs = { ...input };
    // The scoped guest proof, not an arbitrary supplied browser identifier,
    // authorizes a guest session. Do not retain or echo new anonymous IDs.
    delete safeInputs.anonymousId;
    const guest = ownerId ? undefined : mintGuestPredictionProof();
    const session = await createPredictionSession({
        predictor: predictor._id,
        predictorSlug: predictor.slug,
        ...(ownerId ? { user: ownerId } : { guestProofHash: guest!.proofHash, guestProofExpiresAt: guest!.expiresAt }),
        inputs: safeInputs as unknown as Record<string, unknown>,
        datasetVersion: dataset.version,
        datasetYear: recordedDatasetYear(dataset.year), metricKind: recordedMetricKind(predictor.metric),
        resultCount: limited.length,
        results: limited.map(row => ({ ...row, ...(historyCollegeIds.has(row) ? { college: historyCollegeIds.get(row) } : {}) })),
        completedAt: new Date(),
    });

    void incrementPredictorUsage(String(predictor._id));

    logger.info('predictor.run', {
        predictor: predictor.slug,
        matched: rows.length,
        returned: limited.length,
    });

    return {
        sessionId: String(session._id),
        ...(guest ? { guestProof: guest.proof } : {}),
        predictor: {
            name: predictor.name,
            slug: predictor.slug,
            metric: predictor.metric,
            disclaimer: predictor.disclaimer,
            examShortName: predictor.examShortName,
        },
        inputs: safeInputs,
        datasetYear: dataset?.year,
        datasetVersion: dataset?.version,
        rows: limited,
        summary,
        totalMatched: rows.length,
    };
}

export async function listUserPredictionSessions(userId: string, limit = 20) {
    const rows = await listPredictionSessionsForUser(userId, limit);
    return toPlain(rows);
}

export interface PredictionSessionSummary {
    id: string;
    predictorSlug: string;
    resultCount: number;
}

/** Uniformly returns null for missing, expired or unauthorized sessions. */
export async function getPredictionSessionSummary(
    sessionId: string,
    access: PredictionSessionAccess,
): Promise<PredictionSessionSummary | null> {
    const session = await findPredictionSessionSummary(sessionId, access);
    if (!session) return null;
    return { id: String(session._id), predictorSlug: session.predictorSlug, resultCount: session.resultCount };
}

export async function reservePredictionLead(
    sessionId: string, access: PredictionSessionAccess, captureKey: string,
): Promise<boolean> {
    return reservePredictionLeadCapture(sessionId, access, captureKey);
}

export async function linkLeadToPredictionSession(
    sessionId: string, access: PredictionSessionAccess, captureKey: string, leadId: string,
): Promise<boolean> {
    return attachLeadToPredictionSession(sessionId, access, captureKey, leadId);
}

export async function countPredictorsPublished(): Promise<number> {
    return countPublishedPredictors();
}

/* -------------------------- cut-off dataset admin ------------------------- */

/**
 * Names from an upload that will not link to a College row.
 * Bounded on both sides: at most 500 names are checked and 25 reported, because
 * this only drives a warning list in the import preview.
 */
export async function findUnmatchedCollegeNames(names: string[]): Promise<string[]> {
    const bounded = names.slice(0, 500);
    const matched = new Set(await findExistingCollegeNames(bounded));
    return bounded.filter((name) => !matched.has(name)).slice(0, 25);
}

export interface ImportCutoffDatasetInput {
    predictorId: string;
    name: string;
    year: number;
    sourceNote?: string;
    columnMapping: Record<string, string>;
    rows: Record<string, string>[];
    actorId: string;
}

export interface ImportCutoffDatasetResult {
    datasetId: string;
    version: number;
    predictorName: string;
    inserted: number;
    skipped: number;
}

/**
 * Creates the next dataset version and inserts its rows, unpublished.
 *
 * A new version is always created rather than mutating the live one, so the
 * current predictions keep running until an admin publishes the import. Rows that
 * miss a required value or every closing metric are skipped and reported on the
 * dataset instead of failing the whole file.
 */
export async function importCutoffDataset(
    input: ImportCutoffDatasetInput,
): Promise<ImportCutoffDatasetResult | null> {
    const predictor = await getPredictorById(input.predictorId);
    if (!predictor) return null;

    const missing = missingCutoffMappings(input.columnMapping);
    if (missing.length) throw new ConflictError('Map these required columns first: ' + missing.join(', '));
    const validated = validateCutoffRows(input.rows, input.columnMapping);
    const latestVersion = await findLatestDatasetVersion(String(predictor._id));
    const dataset = await createPredictorDataset({
        predictor: predictor._id,
        name: input.name,
        version: latestVersion + 1,
        year: input.year,
        sourceNote: input.sourceNote ?? DEMO_DATA_NOTICE,
        columnMapping: input.columnMapping,
        state: 'draft',
        createdBy: input.actorId,
    });

    const collegeDocs = validated.rows.length ? await listCollegeImportIndex() : [];
    const collegeByName = new Map(collegeDocs.map((row) => [row.name.toLowerCase(), row]));

    const rows = validated.rows.map(row => {
        const college = collegeByName.get(row.collegeName.toLowerCase());
        return {
            ...row,
            dataset: dataset._id,
            predictor: predictor._id,
            exam: predictor.exam,
            examShortName: predictor.examShortName,
            year: input.year,
            college: college?._id,
            collegeSlug: college?.slug,
            stateName: row.stateName || college?.stateName,
            cityName: row.cityName || college?.cityName,
            collegeType: row.collegeType || college?.ownership,
            annualFee: row.annualFee ?? college?.feeRange?.min,
            nirfRank: row.nirfRank ?? college?.ranking?.nirfOverall,
            isPublished: false,
        };
    });
    const inserted = await insertCutoffRows(rows);
    const integrity = await getDatasetRowIntegrity(dataset);
    if (inserted !== rows.length || integrity.total !== inserted || integrity.matching !== inserted) {
        throw new ConflictError('Import row count could not be confirmed. The dataset remains an unpublished draft.');
    }

    await updateDatasetCounts(String(dataset._id), {
        rowCount: input.rows.length,
        validRowCount: inserted,
        invalidRowCount: validated.invalidRows,
        validationErrors: validated.issues,
    });

    return {
        datasetId: String(dataset._id),
        version: dataset.version,
        predictorName: predictor.name,
        inserted,
        skipped: validated.invalidRows,
    };
}

export interface DatasetStateResult {
    datasetId: string;
    name: string;
    version: number;
}

/** A version may be activated only after a nonempty, consistent import.
 * This checks stored counters and actual scoped rows, not source authenticity
 * or transaction isolation. Archived/rolled-back completed versions continue
 * to be eligible for reviewed re-publishing. */
async function assertDatasetReadyForPublication(dataset: PredictorDatasetDoc): Promise<void> {
    const { rowCount, validRowCount, invalidRowCount } = dataset;
    if (!['validated', 'published', 'rolled_back', 'archived'].includes(dataset.state)
        || !Number.isSafeInteger(rowCount) || !Number.isSafeInteger(validRowCount) || !Number.isSafeInteger(invalidRowCount)
        || validRowCount <= 0 || invalidRowCount < 0 || rowCount !== validRowCount + invalidRowCount) {
        throw new ConflictError('Dataset is not a completed, nonempty import. Review or re-import it before publishing.');
    }
    const integrity = await getDatasetRowIntegrity(dataset);
    if (integrity.total !== validRowCount || integrity.matching !== validRowCount) {
        throw new ConflictError('Dataset row count or identity does not match its validated import. Review before publishing.');
    }
}

/**
 * Publishes, rolls back or archives a dataset version.
 *
 * Publishing unpublishes every other row for the predictor first; this is
 * still the existing multi-write workflow, not an atomic transaction. Rolling back re-publishes the previous
 * version when there is one. Returns `null` when the dataset does not exist.
 */
export async function applyDatasetState(
    datasetId: string,
    action: 'publish' | 'rollback' | 'archive',
    actorId: string,
): Promise<DatasetStateResult | null> {
    const dataset = await findDatasetById(datasetId);
    if (!dataset) return null;

    const id = String(dataset._id);
    const predictorId = String(dataset.predictor);

    if (action === 'publish') {
        await assertDatasetReadyForPublication(dataset);
        // Only one published dataset per predictor.
        await rollBackOtherPublishedDatasets(predictorId, id);
        await setCutoffPublishedForPredictor(predictorId, false);
        await setCutoffPublishedForDataset(id, true);

        await updateDatasetState(id, {
            state: 'published',
            publishedAt: new Date(),
            publishedBy: actorId,
        });

        await setPredictorActiveDataset(predictorId, id);
    } else if (action === 'rollback') {
        if (dataset.state !== 'published') throw new ConflictError('Only a currently published dataset can be rolled back.');
        // A rollback is also a publication. Confirm the previous version
        // before mutating the currently published one.
        const previous = await findLatestRolledBackDataset(predictorId, id);
        if (previous) await assertDatasetReadyForPublication(previous);
        await setCutoffPublishedForDataset(id, false);
        await updateDatasetState(id, { state: 'rolled_back' });

        // Re-publish the previous published version, if any.
        if (previous) {
            const previousId = String(previous._id);
            await updateDatasetState(previousId, { state: 'published' });
            await setCutoffPublishedForDataset(previousId, true);
            await setPredictorActiveDataset(predictorId, previousId);
        }
    } else {
        await updateDatasetState(id, { state: 'archived' });
        await setCutoffPublishedForDataset(id, false);
    }

    return { datasetId: id, name: dataset.name, version: dataset.version };
}

export type RemoveDatasetResult =
    | { ok: true; datasetId: string; name: string; version: number }
    | { ok: false; code: 'NOT_FOUND' | 'PUBLISHED' };

/** Deletes a dataset and its cut-off rows. A published version must be rolled back first. */
export async function removeDataset(datasetId: string): Promise<RemoveDatasetResult> {
    const dataset = await findDatasetById(datasetId);
    if (!dataset) return { ok: false, code: 'NOT_FOUND' };
    if (dataset.state === 'published') return { ok: false, code: 'PUBLISHED' };

    const id = String(dataset._id);
    await deleteCutoffsForDataset(id);
    await deletePredictorDataset(id);

    return { ok: true, datasetId: id, name: dataset.name, version: dataset.version };
}

export interface DatasetSummaryRow {
    id: string;
    predictorName: string;
    name: string;
    version: number;
    year: number;
    state: string;
    rowCount: number;
    validRowCount: number;
    invalidRowCount: number;
    publishedAt?: string;
    createdAt: string;
}

export interface CutoffDatasetScreenData {
    predictors: { label: string; value: string }[];
    datasets: DatasetSummaryRow[];
}

/**
 * Predictor picker options plus the dataset version history for the import screen.
 * The predictor name is joined here so the page renders a flat, serialisable row.
 */
export async function getCutoffDatasetScreenData(): Promise<CutoffDatasetScreenData> {
    const [predictors, datasets] = await Promise.all([
        listPredictorOptions().then(toPlain),
        listRecentDatasets().then(toPlain),
    ]);

    return {
        predictors: predictors.map((predictor) => ({
            label: predictor.name,
            value: String(predictor._id),
        })),
        datasets: datasets.map((dataset) => ({
            id: String(dataset._id),
            predictorName: (dataset.predictor as unknown as { name?: string })?.name ?? '—',
            name: dataset.name,
            version: dataset.version,
            year: dataset.year,
            state: dataset.state,
            rowCount: dataset.rowCount,
            validRowCount: dataset.validRowCount,
            invalidRowCount: dataset.invalidRowCount,
            publishedAt: dataset.publishedAt ? String(dataset.publishedAt) : undefined,
            createdAt: String(dataset.createdAt),
        })),
    };
}
