import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionActor } from '@/lib/auth/rbac';

const mock = vi.hoisted(() => ({
    connect: vi.fn(), findOne: vi.fn(), predictorRead: vi.fn(), dataset: vi.fn(), exists: vi.fn(), cutoffRead: vi.fn(),
    predictorMaxTime: vi.fn(), cutoffMaxTime: vi.fn(), datasetFind: vi.fn(), datasetLimit: vi.fn(), datasetMaxTime: vi.fn(),
}));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/predictor.model', () => ({
    Predictor: { findOne: mock.findOne },
    Cutoff: { exists: mock.exists },
    PredictorDataset: { find: mock.datasetFind },
}));
import { getPredictorReadiness } from '@/services/admin/predictor-readiness.service';

const id = new Types.ObjectId();
const datasetId = new Types.ObjectId();
const actor = { id: 'admin', roles: ['admin'], permissions: ['predictor.read', 'cutoff.import'] } as SessionActor;
const definition = { _id: id, status: 'published', isDeleted: false, metric: 'rank', activeDataset: datasetId };
const dataset = { _id: datasetId, predictor: id, state: 'published', year: 2026, version: 1 };

beforeEach(() => {
    vi.resetAllMocks();
    mock.connect.mockResolvedValue(undefined);
    mock.predictorMaxTime.mockReturnValue({ lean: () => ({ exec: mock.predictorRead }) });
    mock.findOne.mockReturnValue({ maxTimeMS: mock.predictorMaxTime });
    mock.predictorRead.mockResolvedValue(definition);
    mock.datasetMaxTime.mockReturnValue({ lean: () => ({ exec: mock.dataset }) });
    mock.datasetLimit.mockReturnValue({ maxTimeMS: mock.datasetMaxTime });
    mock.datasetFind.mockReturnValue({ limit: mock.datasetLimit });
    mock.dataset.mockResolvedValue([dataset]);
    mock.cutoffMaxTime.mockReturnValue({ exec: mock.cutoffRead });
    mock.exists.mockReturnValue({ maxTimeMS: mock.cutoffMaxTime });
    mock.cutoffRead.mockResolvedValue({ _id: new Types.ObjectId() });
});

describe('admin predictor readiness probe', () => {
    it.each([[['predictor.read']], [['cutoff.import']], [[]]])('denies missing permissions (%s) before touching data', async (permissions) => {
        await expect(getPredictorReadiness({ ...actor, permissions }, id.toHexString())).rejects.toThrow('permission');
        expect(mock.connect).not.toHaveBeenCalled();
    });

    it('denies a nonstaff account even with both permissions', async () => {
        await expect(getPredictorReadiness({ ...actor, roles: [] }, id.toHexString())).rejects.toThrow('permission');
        expect(mock.connect).not.toHaveBeenCalled();
    });

    it('projects only operational definition fields and checks exact snapshot/metric identity with bounded existence', async () => {
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'published-data-found', year: 2026, version: 1, metric: 'rank' });
        expect(mock.findOne).toHaveBeenCalledExactlyOnceWith({ _id: id }, { _id: 1, status: 1, isDeleted: 1, metric: 1, activeDataset: 1 });
        expect(mock.datasetFind).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ predictor: id, state: 'published', $nor: expect.any(Array) }), { _id: 1, predictor: 1, state: 1, version: 1, year: 1 });
        expect(mock.datasetLimit).toHaveBeenCalledExactlyOnceWith(2);
        expect(mock.datasetMaxTime).toHaveBeenCalledExactlyOnceWith(2000);
        expect(mock.exists).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            predictor: id, dataset: datasetId, isPublished: true, year: 2026,
            closingRank: { $gte: 1, $lte: Number.MAX_SAFE_INTEGER },
            $expr: { $and: [
                { $eq: ['$predictor', id] }, { $eq: ['$dataset', datasetId] },
                { $eq: ['$year', 2026] }, { $eq: ['$isPublished', true] },
                { $cond: [{ $isNumber: '$closingRank' }, { $eq: ['$closingRank', { $trunc: '$closingRank' }] }, false] },
            ] },
        }));
        expect(mock.predictorMaxTime).toHaveBeenCalledWith(2000);
        expect(mock.cutoffMaxTime).toHaveBeenCalledWith(2000);
    });

    it.each([
        ['percentile', 'closingPercentile', 100],
        ['score', 'closingScore', Number.MAX_VALUE],
    ])('keeps %s separate from other closing metrics', async (metric, field, upper) => {
        mock.predictorRead.mockResolvedValue({ ...definition, metric });
        mock.cutoffRead.mockResolvedValue(null);
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'no-metric-rows', year: 2026, version: 1, metric });
        expect(mock.exists).toHaveBeenCalledWith(expect.objectContaining({ [field]: { $gte: 0, $lte: upper } }));
    });

    it('distinguishes no valid dataset from no cutoff row, and neither from an outage', async () => {
        mock.predictorRead.mockResolvedValueOnce({ ...definition, activeDataset: undefined });
        mock.dataset.mockResolvedValueOnce([]);
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'no-dataset' });
        expect(mock.exists).not.toHaveBeenCalled();

        mock.cutoffRead.mockResolvedValueOnce(null);
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'no-metric-rows', year: 2026, version: 1, metric: 'rank' });

        mock.dataset.mockRejectedValueOnce(new Error('private detail'));
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'unavailable' });
        mock.cutoffRead.mockRejectedValueOnce(new Error('private detail'));
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'unavailable' });
    });

    it('reports conflicting snapshots and pointer mismatches separately from absence', async () => {
        mock.dataset.mockResolvedValueOnce([]);
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'dataset-inconsistent' });
        mock.dataset.mockResolvedValueOnce([dataset, { ...dataset, _id: new Types.ObjectId() }]);
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'dataset-inconsistent' });
        mock.dataset.mockResolvedValueOnce([{ ...dataset, _id: new Types.ObjectId() }]);
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'dataset-inconsistent' });
        expect(mock.exists).not.toHaveBeenCalled();
    });

    it('withholds checks for nonpublished, malformed definition or dataset metadata', async () => {
        mock.predictorRead.mockResolvedValueOnce({ ...definition, status: 'draft' });
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'not-published' });
        mock.predictorRead.mockResolvedValueOnce({ ...definition, metric: ['rank'] });
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'configuration-invalid' });
        mock.predictorRead.mockResolvedValueOnce({ ...definition, activeDataset: [datasetId] });
        await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'configuration-invalid' });
        expect(mock.dataset).not.toHaveBeenCalled();

        for (const override of [{ year: [2026] }, { predictor: [id] }, { state: ['published'] }, { version: [1] }]) {
            mock.dataset.mockResolvedValueOnce([{ ...dataset, ...override }]);
            await expect(getPredictorReadiness(actor, id.toHexString())).resolves.toEqual({ state: 'dataset-invalid' });
        }
        expect(mock.exists).not.toHaveBeenCalled();
    });
});
