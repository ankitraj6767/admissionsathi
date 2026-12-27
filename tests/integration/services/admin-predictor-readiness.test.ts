import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Cutoff, Predictor, PredictorDataset } from '@/db/models/predictor.model';
import { mongoose } from '@/db/connect';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import type { SessionActor } from '@/lib/auth/rbac';
import { getPredictorReadiness } from '@/services/admin/predictor-readiness.service';

const actor = { id: 'operator', roles: ['admin'], permissions: ['predictor.read', 'cutoff.import'] } as SessionActor;

async function seed() {
    const predictor = await Predictor.create({ name: 'Test engineering', slug: 'test-engineering', metric: 'rank', status: 'published' });
    const dataset = await PredictorDataset.create({ predictor: predictor._id, name: 'Historical cohort', year: 2026, version: 1, state: 'published' });
    return { predictor, dataset };
}

describe('admin predictor readiness against disposable MongoDB', () => {
    it('ignores malformed scalar identities and invalid closing ranks before identifying a literal matching row', async () => {
        const { predictor, dataset } = await seed();
        const rows = mongoose.connection.collection(Cutoff.collection.name);
        const raw = { predictor: predictor._id, dataset: dataset._id, year: 2026, isPublished: true };
        await rows.insertMany([
            { ...raw, closingRank: [100] },
            { ...raw, closingRank: 1.5 },
            { ...raw, closingRank: 0 },
            { ...raw, closingRank: Infinity },
            { ...raw, closingRank: NaN },
            { ...raw, closingRank: 300, year: [2026] },
            { ...raw, closingRank: 300, isPublished: [true] },
            { ...raw, closingRank: 300, predictor: [predictor._id] },
            { ...raw, closingRank: 300, dataset: [dataset._id] },
            { ...raw, closingPercentile: 97 },
            { ...raw, closingRank: 300, year: 2025 },
            { ...raw, closingRank: 300, isPublished: false },
        ]);
        await expect(getPredictorReadiness(actor, String(predictor._id))).resolves.toEqual({ state: 'no-metric-rows', year: 2026, version: 1, metric: 'rank' });
        await rows.insertOne({ ...raw, closingRank: 100 });
        await expect(getPredictorReadiness(actor, String(predictor._id))).resolves.toEqual({ state: 'published-data-found', year: 2026, version: 1, metric: 'rank' });
    });

    it('fails closed for legacy array-valued published snapshot metadata', async () => {
        const { predictor, dataset } = await seed();
        const raw = mongoose.connection.collection(PredictorDataset.collection.name);
        await raw.updateOne({ _id: dataset._id }, { $set: { predictor: [predictor._id] } });
        await expect(getPredictorReadiness(actor, String(predictor._id))).resolves.toEqual({ state: 'dataset-invalid' });
        await raw.updateOne({ _id: dataset._id }, { $set: { predictor: predictor._id, state: ['published'] } });
        await expect(getPredictorReadiness(actor, String(predictor._id))).resolves.toEqual({ state: 'dataset-invalid' });
    });

    it('rejects ambiguous, known demo and pointer-mismatched snapshots', async () => {
        const { predictor, dataset } = await seed();
        await Predictor.updateOne({ _id: predictor._id }, { $set: { activeDataset: new Types.ObjectId() } });
        await expect(getPredictorReadiness(actor, String(predictor._id))).resolves.toEqual({ state: 'dataset-inconsistent' });
        await Predictor.updateOne({ _id: predictor._id }, { $set: { activeDataset: dataset._id } });
        const other = await PredictorDataset.create({ predictor: predictor._id, name: 'Second snapshot', year: 2025, version: 2, state: 'published' });
        await expect(getPredictorReadiness(actor, String(predictor._id))).resolves.toEqual({ state: 'dataset-inconsistent' });
        await PredictorDataset.deleteOne({ _id: other._id });
        await PredictorDataset.updateOne({ _id: dataset._id }, { $set: { sourceNote: DEMO_DATA_NOTICE, sourceFileName: 'rank-demo.csv' } });
        await expect(getPredictorReadiness(actor, String(predictor._id))).resolves.toEqual({ state: 'dataset-inconsistent' });
        await Predictor.updateOne({ _id: predictor._id }, { $unset: { activeDataset: 1 } });
        await expect(getPredictorReadiness(actor, String(predictor._id))).resolves.toEqual({ state: 'no-dataset' });
    });
});
