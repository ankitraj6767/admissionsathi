import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ predictor: vi.fn(), dataset: vi.fn(), candidates: vi.fn(), create: vi.fn(), increment: vi.fn() }));
vi.mock('@/db/repositories/predictor.repository', () => ({
    getPredictorForRunBySlug: mocks.predictor, getActiveDatasetForRun: mocks.dataset, findCutoffCandidates: mocks.candidates,
    createPredictionSession: mocks.create, incrementPredictorUsage: mocks.increment,
}));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: (v: unknown) => v }));
vi.mock('@/lib/cache', () => ({ CACHE_TAGS: { predictors: 'predictors' }, CACHE_TTL: { long: 3600 }, cached: (v: unknown) => v }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), warn: vi.fn() } }));
import { runPrediction, PredictorDatasetUnavailableError } from '@/services/predictor.service';

const predictor = new Types.ObjectId(), dataset = new Types.ObjectId(), college = new Types.ObjectId();
const input = { predictorSlug: 'test-predictor', metricValue: 100, category: 'General' as const, round: 1, branches: [], preferredStates: [] };
beforeEach(() => {
    vi.resetAllMocks();
    mocks.predictor.mockResolvedValue({ _id: predictor, activeDataset: dataset, name: 'Test', slug: 'test-predictor', metric: 'rank', metricDirection: 'lower_is_better' });
    mocks.dataset.mockResolvedValue({ _id: dataset, year: 2025, version: 3 });
    mocks.candidates.mockResolvedValue([{ college, collegeName: 'College', collegeSlug: 'college', branchName: 'Branch', category: 'General', quota: 'All India', round: 1, closingRank: 700 }]);
    mocks.create.mockResolvedValue({ _id: new Types.ObjectId() });
});
describe('recorded source snapshot at prediction time', () => {
    it('records exact source metadata and cutoff identity only in storage, not public result', async () => {
        const result = await runPrediction({ ...input, anonymousId: 'CALLER_TRACKER' }, String(new Types.ObjectId()));
        expect(mocks.dataset).toHaveBeenCalledExactlyOnceWith(String(predictor), String(dataset));
        expect(mocks.candidates).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ datasetId: String(dataset), datasetYear: 2025, datasetVersion: 3 }));
        expect(mocks.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ datasetYear: 2025, metricKind: 'rank', datasetVersion: 3, results: [expect.objectContaining({ college, previousClosing: 700 })] }));
        expect(result).toMatchObject({ datasetYear: 2025, datasetVersion: 3, rows: [{ previousClosing: 700 }] });
        expect(result?.rows[0]).not.toHaveProperty('college');
        expect(result?.rows[0]).not.toHaveProperty('expectedClosing');
        expect(mocks.create.mock.calls[0][0].results[0]).not.toHaveProperty('expectedClosing');
        expect(result?.rows[0].bandLabel).toContain('historical fit');
        expect(JSON.stringify(mocks.create.mock.calls)).not.toContain('CALLER_TRACKER');
        expect(JSON.stringify(result)).not.toContain('CALLER_TRACKER');
    });
    it('rejects invalid source metadata before candidate lookup or persistence', async () => {
        mocks.dataset.mockResolvedValueOnce({ _id: dataset, year: 0, version: 3 });
        await expect(runPrediction(input, String(new Types.ObjectId()))).rejects.toBeInstanceOf(PredictorDatasetUnavailableError);
        mocks.dataset.mockResolvedValueOnce({ _id: dataset, year: 2025, version: 0 });
        await expect(runPrediction(input, String(new Types.ObjectId()))).rejects.toBeInstanceOf(PredictorDatasetUnavailableError);
        expect(mocks.candidates).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
    });
    it('creates no run or lead-eligible session when a pinned dataset disappears or read fails', async () => {
        mocks.candidates.mockResolvedValueOnce(null);
        await expect(runPrediction(input, String(new Types.ObjectId()))).rejects.toBeInstanceOf(PredictorDatasetUnavailableError);
        mocks.candidates.mockRejectedValueOnce(new Error('outage'));
        await expect(runPrediction(input, String(new Types.ObjectId()))).rejects.toThrow('outage');
        expect(mocks.create).not.toHaveBeenCalled();
    });
});
