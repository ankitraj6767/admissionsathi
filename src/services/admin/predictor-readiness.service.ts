import 'server-only';
import { Types } from 'mongoose';
import { Cutoff, Predictor, PredictorDataset } from '@/db/models/predictor.model';
import { connectToDatabase } from '@/db/connect';
import { DEMO_CUTOFF_DATASET_FINGERPRINT } from '@/config/demo-catalog';
import { CONTENT_STATUS } from '@/config/constants';
import { AuthorizationError, canAll, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { recordedDatasetYear, recordedMetricKind, type RecordedMetricKind } from '@/lib/prediction-history';

export type PredictorReadiness =
    | { state: 'not-published' | 'configuration-invalid' | 'no-dataset' | 'dataset-inconsistent' | 'dataset-invalid' | 'unavailable' }
    | { state: 'no-metric-rows' | 'published-data-found'; year: number; version: number; metric: RecordedMetricKind };

function isObjectId(value: unknown): value is Types.ObjectId {
    return value instanceof Types.ObjectId;
}

/** Only the same predictor + published non-demo snapshot + scalar closing
 * metric can contribute. This is an existence probe, not an integrity audit,
 * row count, prediction invocation or accuracy evaluation. */
function cutoffProbe(predictor: Types.ObjectId, dataset: Types.ObjectId, year: number, metric: RecordedMetricKind) {
    const field = metric === 'rank' ? 'closingRank' : metric === 'percentile' ? 'closingPercentile' : 'closingScore';
    const path = '$' + field;
    const lower = metric === 'rank' ? 1 : 0;
    const upper = metric === 'rank' ? Number.MAX_SAFE_INTEGER : metric === 'percentile' ? 100 : Number.MAX_VALUE;
    return {
        predictor, dataset, year, isPublished: true,
        [field]: { $gte: lower, $lte: upper },
        $expr: {
            $and: [
                { $eq: ['$predictor', predictor] }, { $eq: ['$dataset', dataset] },
                { $eq: ['$year', year] }, { $eq: ['$isPublished', true] },
                { $cond: [
                    { $isNumber: path },
                    metric === 'rank' ? { $eq: [path, { $trunc: path }] } : true,
                    false,
                ] },
            ],
        },
    };
}

/** Existing cutoff-import permission already grants dataset inspection. Do
 * not broaden it to generic predictor readers or send identifiers/rows,
 * internal validation errors, user inputs or prediction-session details. */
export async function getPredictorReadiness(actor: SessionActor, id: string): Promise<PredictorReadiness> {
    if (!isStaff(actor) || !canAll(actor, ['predictor.read', 'cutoff.import'])) throw new AuthorizationError();
    if (!/^[0-9a-f]{24}$/i.test(id)) return { state: 'configuration-invalid' };
    try {
        await connectToDatabase();
        const predictorId = new Types.ObjectId(id);
        const predictor = await Predictor.findOne({ _id: predictorId }, {
            _id: 1, status: 1, isDeleted: 1, metric: 1, activeDataset: 1,
        }).maxTimeMS(2_000).lean().exec();
        if (!predictor || predictor.isDeleted === true) return { state: 'not-published' };
        const metric = recordedMetricKind(predictor.metric);
        if (!CONTENT_STATUS.includes(predictor.status) || !metric || (predictor.isDeleted !== undefined && predictor.isDeleted !== false)
            || (predictor.activeDataset != null && !isObjectId(predictor.activeDataset))) return { state: 'configuration-invalid' };
        if (predictor.status !== 'published') return { state: 'not-published' };

        // Match the runtime's bounded non-demo snapshot selection, but also
        // inspect scalar parent/status: Mongo equality can match array values.
        // A malformed competing snapshot must not silently disappear.
        const datasets = await PredictorDataset.find({
            predictor: predictorId, state: 'published', $nor: [DEMO_CUTOFF_DATASET_FINGERPRINT],
        }, { _id: 1, predictor: 1, state: 1, version: 1, year: 1 }).limit(2).maxTimeMS(2_000).lean().exec();
        if (datasets.length === 0) return { state: predictor.activeDataset ? 'dataset-inconsistent' : 'no-dataset' };
        if (datasets.length !== 1) return { state: 'dataset-inconsistent' };
        const dataset = datasets[0];
        const year = recordedDatasetYear(dataset.year);
        if (!isObjectId(dataset._id) || !isObjectId(dataset.predictor) || !dataset.predictor.equals(predictorId)
            || dataset.state !== 'published' || year === undefined || !Number.isSafeInteger(dataset.version) || dataset.version < 1) return { state: 'dataset-invalid' };
        if (predictor.activeDataset && !predictor.activeDataset.equals(dataset._id)) return { state: 'dataset-inconsistent' };

        const exists = await Cutoff.exists(cutoffProbe(predictorId, dataset._id, year, metric)).maxTimeMS(2_000).exec();
        return { state: exists ? 'published-data-found' : 'no-metric-rows', year, version: dataset.version, metric };
    } catch {
        return { state: 'unavailable' };
    }
}
