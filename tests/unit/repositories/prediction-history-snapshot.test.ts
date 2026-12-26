import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
    connect: vi.fn(), history: vi.fn(), historyExec: vi.fn(), datasetFind: vi.fn(), datasetExists: vi.fn(),
    predictorFind: vi.fn(), predictorOne: vi.fn(), collegeFind: vi.fn(), cutoffFind: vi.fn(), cutoffExists: vi.fn(), cutoffRead: vi.fn(),
}));
vi.mock('@/db/connect', () => ({ connectToDatabase: mocks.connect }));
vi.mock('@/db/models/predictor.model', () => ({
    PredictionSession: { aggregate: mocks.history },
    PredictorDataset: { find: mocks.datasetFind, exists: mocks.datasetExists },
    Predictor: { find: mocks.predictorFind, findOne: mocks.predictorOne },
    Cutoff: { find: mocks.cutoffFind, exists: mocks.cutoffExists },
}));
vi.mock('@/db/models/college.model', () => ({ College: { find: mocks.collegeFind } }));
vi.mock('@/db/models/lead.model', () => ({ Lead: {} }));
vi.mock('@/db/repositories/base.repository', () => ({}));
import { findCutoffCandidates, getActiveDatasetForRun, getPredictorForRunBySlug, listPredictionSessionsForUser } from '@/db/repositories/predictor.repository';
import { PUBLIC_COLLEGE_FILTER, DEMO_CUTOFF_DATASET_FINGERPRINT } from '@/config/demo-catalog';

const owner = new Types.ObjectId(), predictor = new Types.ObjectId(), college = new Types.ObjectId(), absent = new Types.ObjectId();
const dataset = new Types.ObjectId();
const row = { _id: new Types.ObjectId(), predictor, predictorSlug: 'old-predictor', datasetVersion: 2, datasetYear: 2025, metricKind: 'rank', inputs: { metricValue: 100 }, resultCount: 3, storedResultRows: 3, results: [{ college, collegeName: 'Old name', band: 'high' }, { college: absent, collegeName: 'Unavailable' }, { collegeName: 'Legacy', collegeSlug: 'untrusted-legacy' }], lead: 'private' };
function chain(result: unknown) {
    const q = { limit: vi.fn(), maxTimeMS: vi.fn(), lean: vi.fn(), exec: vi.fn().mockResolvedValue(result) };
    q.limit.mockReturnValue(q); q.maxTimeMS.mockReturnValue(q); q.lean.mockReturnValue(q);
    return q;
}
const query = { predictorId: String(predictor), datasetId: String(dataset), datasetVersion: 2, datasetYear: 2025, metric: 'rank' as const, value: 100, toleranceFactor: 0.5 };
beforeEach(() => {
    vi.resetAllMocks();
    mocks.history.mockReturnValue({ option: () => ({ exec: mocks.historyExec }) });
    mocks.historyExec.mockResolvedValue([row]);
    mocks.predictorOne.mockReturnValue(chain({ _id: predictor }));
    mocks.predictorFind.mockReturnValue(chain([{ _id: predictor, slug: 'current-predictor' }]));
    mocks.collegeFind.mockReturnValue(chain([{ _id: college, slug: 'current-college' }]));
    mocks.datasetFind.mockReturnValue(chain([{ _id: dataset }]));
    mocks.datasetExists.mockImplementation(() => chain({ _id: dataset }));
    mocks.cutoffExists.mockReturnValue(chain({ _id: new Types.ObjectId() }));
    mocks.cutoffFind.mockReturnValue({ sort: () => ({ limit: () => ({ maxTimeMS: () => ({ lean: () => ({ exec: mocks.cutoffRead }) }) }) }) });
    mocks.cutoffRead.mockResolvedValue([{ collegeName: 'Exact cutoff' }]);
});
describe('strict prediction history', () => {
    it('matches exact owner, bounds rows/results, positively projects typed inputs and only joins exact current IDs', async () => {
        const [history] = await listPredictionSessionsForUser(String(owner), 999);
        const pipeline = mocks.history.mock.calls[0][0];
        expect(pipeline[0]).toEqual({ $match: { user: owner } });
        expect(pipeline[1]).toEqual({ $sort: { createdAt: -1, _id: -1 } });
        expect(pipeline[2]).toEqual({ $limit: 30 });
        expect(pipeline[3].$project.results.$map.input.$slice[1]).toBe(8);
        for (const field of ['lead', 'userAgent', 'anonymousId', 'guestProofHash', 'leadCaptureKey', 'user']) expect(pipeline[3].$project).not.toHaveProperty(field);
        expect(pipeline[3].$project.inputs).not.toHaveProperty('anonymousId');
        expect(pipeline[3].$project.results.$map.in).not.toHaveProperty('collegeSlug');
        expect(mocks.predictorFind).toHaveBeenCalledWith({ _id: { $in: [predictor] }, status: 'published', isDeleted: { $ne: true } }, { _id: 1, slug: 1 });
        expect(mocks.collegeFind).toHaveBeenCalledWith({ _id: { $in: [college, absent] }, ...PUBLIC_COLLEGE_FILTER, isDeleted: { $ne: true } }, { _id: 1, slug: 1 });
        expect(history).toMatchObject({ currentPredictorSlug: 'current-predictor', results: [{ currentCollegeSlug: 'current-college' }, { currentCollegeSlug: undefined }, { currentCollegeSlug: undefined }] });
        expect(JSON.stringify(history)).not.toContain('untrusted-legacy');
        expect(history).not.toHaveProperty('lead');
        expect(history.results[0]).not.toHaveProperty('college');
    });
    it('rejects malformed owners before connect and propagates DB failure rather than returning no runs', async () => {
        await expect(listPredictionSessionsForUser('bad')).rejects.toThrow('unavailable');
        expect(mocks.connect).not.toHaveBeenCalled();
        mocks.historyExec.mockRejectedValueOnce(new Error('outage'));
        await expect(listPredictionSessionsForUser(String(owner))).rejects.toThrow('outage');
    });
});
describe('pinned active dataset reads', () => {
    it('strictly reads only currently published predictors and does not hide an outage as not found', async () => {
        expect(await getPredictorForRunBySlug('test')).toMatchObject({ _id: predictor });
        expect(mocks.predictorOne).toHaveBeenCalledExactlyOnceWith({ slug: 'test', status: 'published', isDeleted: { $ne: true } });
        mocks.predictorOne.mockReturnValueOnce(chain(null));
        expect(await getPredictorForRunBySlug('missing')).toBeNull();
        const failure = chain(null);
        failure.exec.mockRejectedValueOnce(new Error('read outage'));
        mocks.predictorOne.mockReturnValueOnce(failure);
        await expect(getPredictorForRunBySlug('test')).rejects.toThrow('read outage');
    });
    it('strictly selects one published non-demo dataset and rejects mismatch or ambiguous publication', async () => {
        expect(await getActiveDatasetForRun(String(predictor), String(dataset))).toMatchObject({ _id: dataset });
        expect(mocks.datasetFind).toHaveBeenCalledWith({ predictor: String(predictor), state: 'published', $nor: [DEMO_CUTOFF_DATASET_FINGERPRINT] }, { _id: 1, version: 1, year: 1 });
        expect(await getActiveDatasetForRun(String(predictor), String(absent))).toBeNull();
        mocks.datasetFind.mockReturnValueOnce(chain([{ _id: dataset }, { _id: absent }]));
        expect(await getActiveDatasetForRun(String(predictor))).toBeNull();
    });
    it('pins candidate query and both source checks to the exact prior dataset/version/year rather than selecting a new dataset', async () => {
        expect(await findCutoffCandidates(query)).toEqual([{ collegeName: 'Exact cutoff' }]);
        expect(mocks.cutoffFind).toHaveBeenCalledExactlyOnceWith({ predictor: String(predictor), dataset: String(dataset), isPublished: true, closingRank: { $gte: 200 } });
        expect(mocks.datasetExists).toHaveBeenCalledTimes(2);
        for (const [filter] of mocks.datasetExists.mock.calls) expect(filter).toMatchObject({ _id: String(dataset), predictor: String(predictor), version: 2, year: 2025, state: 'published' });
        expect(mocks.datasetFind).not.toHaveBeenCalled();
    });
    it('fails closed if publication changes mid-read, source rows disappear, or database fails; legitimate no-match stays empty', async () => {
        mocks.datasetExists.mockReturnValueOnce(chain({ _id: dataset })).mockReturnValueOnce(chain(null));
        expect(await findCutoffCandidates(query)).toBeNull();
        mocks.cutoffRead.mockResolvedValue([]);
        mocks.cutoffExists.mockReturnValueOnce(chain(null));
        expect(await findCutoffCandidates(query)).toBeNull();
        expect(await findCutoffCandidates(query)).toEqual([]);
        mocks.cutoffRead.mockRejectedValueOnce(new Error('cutoff read failed'));
        await expect(findCutoffCandidates(query)).rejects.toThrow('cutoff read failed');
    });
});
