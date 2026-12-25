import { describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ connect: vi.fn(), college: vi.fn(), rank: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/college.model', () => ({ College: { aggregate: mock.college }, Ranking: { aggregate: mock.rank } }));
import { getManifestCoverage, manifestCollegePipeline, manifestRankingPipeline, MANIFEST_SNAPSHOT_LIMIT } from '@/services/admin/manifest-coverage.service';
const actor = { roles: ['super_admin'], permissions: ['college.read', 'college.update', 'ranking.manage'] };
const result = (rows: unknown[]) => ({ option: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(rows) }) });
describe('bounded manifest identity snapshots', () => {
    it('rejects missing ranking permission before any database access', async () => {
        await expect(getManifestCoverage({ ...actor, permissions: ['college.read', 'college.update'] })).rejects.toThrow();
        expect(mock.connect).not.toHaveBeenCalled();
    });
    it('performs exact all-status projections with a sentinel row cap and no unrelated private fields', () => {
        for (const pipeline of [manifestCollegePipeline(), manifestRankingPipeline()]) {
            expect(pipeline[0]).toEqual({ $sort: { _id: 1 } });
            expect(pipeline[1]).toEqual({ $limit: MANIFEST_SNAPSHOT_LIMIT + 1 });
            expect(JSON.stringify(pipeline)).not.toMatch(/phone|email|userAgent|message|student|tokenHash/);
        }
        expect(JSON.stringify(manifestCollegePipeline())).toContain('$contact.website');
        expect(JSON.stringify(manifestCollegePipeline())).toContain('$dataSourceNote');
        expect(JSON.stringify(manifestCollegePipeline())).toContain('$isDeleted');
    });
    it('refuses partial rows, oversized fields or outage rather than returning false missing counts', async () => {
        mock.connect.mockResolvedValue(undefined);
        mock.college.mockReturnValue(result(Array(MANIFEST_SNAPSHOT_LIMIT + 1).fill({})));
        mock.rank.mockReturnValue(result([]));
        expect(await getManifestCoverage(actor)).toBeNull();
        mock.college.mockReturnValue(result([{ oversized: true }]));
        expect(await getManifestCoverage(actor)).toBeNull();
        mock.college.mockReturnValue(result([]));
        mock.rank.mockReturnValue(result([{ oversized: true }]));
        expect(await getManifestCoverage(actor)).toBeNull();
        mock.connect.mockRejectedValueOnce(new Error('fixture unavailable'));
        expect(await getManifestCoverage(actor)).toBeNull();
    });
    it('reports an available empty bounded snapshot accurately', async () => {
        mock.connect.mockResolvedValue(undefined);
        mock.college.mockReturnValue(result([])); mock.rank.mockReturnValue(result([]));
        const report = await getManifestCoverage(actor);
        expect(report?.counts.missing).toBe(220);
        expect(mock.college.mock.results[0].value.option).toHaveBeenCalledWith({ maxTimeMS: 4000 });
    });
});
