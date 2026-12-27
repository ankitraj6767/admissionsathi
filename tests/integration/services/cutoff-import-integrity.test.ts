import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { Cutoff, Predictor, PredictorDataset } from '@/db/models/predictor.model';
import { applyDatasetState, importCutoffDataset } from '@/services/predictor.service';
const actorId = String(new Types.ObjectId());
const mapping = { collegeName: 'College', branchName: 'Branch', category: 'Category', closingRank: 'Rank', closingPercentile: 'Percentile', annualFee: 'Fee', round: 'Round' };
const row = { College: 'Synthetic college', Branch: 'B.Tech', Category: 'General', Rank: '100' };
async function seedPredictor() {
    return Predictor.create({ name: 'Synthetic predictor', slug: 'fixture-predictor', examShortName: 'Test',
        metric: 'rank', metricDirection: 'lower_is_better', status: 'published' });
}
async function committed(predictorId: string, rows: Record<string, string>[]) {
    return importCutoffDataset({ predictorId, name: 'Synthetic import', year: 2025, sourceNote: 'Synthetic fixture only',
        columnMapping: mapping, rows, actorId });
}
describe('draft-first cutoff import and activation on disposable Mongo', () => {
    it('skips every invalid mapped value exactly and finalizes only confirmed nonempty imports', async () => {
        const predictor = await seedPredictor();
        const result = await committed(String(predictor._id), [row, { ...row, Fee: '-1' }, { ...row, Round: '13' }, { ...row, Rank: ' ', Percentile: '99.123' }]);
        expect(result).toMatchObject({ inserted: 2, skipped: 2 });
        expect(await PredictorDataset.findById(result?.datasetId).lean()).toMatchObject({ state: 'validated', rowCount: 4, validRowCount: 2, invalidRowCount: 2,
            validationErrors: [{ row: 3, message: 'Annual fee must be at least 0' }, { row: 4, message: 'Round must be between 1 and 12' }] });
        expect(await Cutoff.countDocuments({ dataset: result?.datasetId, isPublished: false })).toBe(2);
        await applyDatasetState(result!.datasetId, 'publish', actorId);
        expect(await PredictorDataset.findById(result?.datasetId).lean()).toMatchObject({ state: 'published' });
        expect(await Cutoff.countDocuments({ dataset: result?.datasetId, isPublished: true })).toBe(2);
        const empty = await committed(String(predictor._id), [{ ...row, Rank: ' ' }]);
        expect(await PredictorDataset.findById(empty!.datasetId).lean()).toMatchObject({ state: 'draft', rowCount: 1, validRowCount: 0, invalidRowCount: 1 });
        await expect(applyDatasetState(empty!.datasetId, 'publish', actorId)).rejects.toThrow('completed, nonempty import');
        expect(await PredictorDataset.countDocuments({ state: 'published' })).toBe(1);
    });
    it('a transport/insert interruption leaves any partial rows private in draft and blocks publication', async () => {
        const predictor = await seedPredictor();
        // Recreate an interrupted write with one real persisted row, then
        // throw before the remaining row could be confirmed.
        const spy = vi.spyOn(Cutoff, 'insertMany').mockImplementationOnce(async () => {
            const draft = await PredictorDataset.findOne({ predictor: predictor._id, state: 'draft' }).lean();
            await Cutoff.create({
                dataset: draft!._id, predictor: predictor._id, year: 2025, round: 1,
                collegeName: 'Synthetic college', branchName: 'B.Tech', category: 'General',
                quota: 'All India', closingRank: 100, isPublished: false,
            });
            throw new Error('Synthetic insert interruption');
        });
        try {
            await expect(committed(String(predictor._id), [row, { ...row, College: 'Second synthetic college' }])).rejects.toThrow('Synthetic insert interruption');
        } finally { spy.mockRestore(); }
        const dataset = await PredictorDataset.findOne({ predictor: predictor._id }).lean();
        expect(dataset).toMatchObject({ state: 'draft', rowCount: 0, validRowCount: 0 });
        expect(await Cutoff.countDocuments({ dataset: dataset?._id, isPublished: false })).toBe(1);
        await expect(applyDatasetState(String(dataset?._id), 'publish', actorId)).rejects.toThrow('completed, nonempty import');
        expect(await Cutoff.countDocuments({ isPublished: true })).toBe(0);
    });
    it('count and identity mismatches fail before changing the existing live version, including rollback target checks', async () => {
        const predictor = await seedPredictor();
        const live = await committed(String(predictor._id), [row]);
        await applyDatasetState(live!.datasetId, 'publish', actorId);
        const bad = await committed(String(predictor._id), [row]);
        await Cutoff.updateOne({ dataset: bad!.datasetId }, { $set: { year: 2024 } });
        await expect(applyDatasetState(bad!.datasetId, 'publish', actorId)).rejects.toThrow('row count or identity');
        expect(await PredictorDataset.findById(live!.datasetId).lean()).toMatchObject({ state: 'published' });
        expect(await Cutoff.countDocuments({ dataset: live!.datasetId, isPublished: true })).toBe(1);
        const second = await committed(String(predictor._id), [row]);
        await applyDatasetState(second!.datasetId, 'publish', actorId);
        await Cutoff.deleteMany({ dataset: live!.datasetId });
        await expect(applyDatasetState(second!.datasetId, 'rollback', actorId)).rejects.toThrow('row count or identity');
        expect(await PredictorDataset.findById(second!.datasetId).lean()).toMatchObject({ state: 'published' });
        await expect(applyDatasetState(bad!.datasetId, 'rollback', actorId)).rejects.toThrow('currently published');
        expect(await PredictorDataset.countDocuments({ state: 'published' })).toBe(1);
    });
});
