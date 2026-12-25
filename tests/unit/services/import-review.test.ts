import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getImportReview } from '@/services/admin/import-review.service';
import { expectedCollegeSlug, selectedCohort } from '@/lib/admin/import-review';

const mocks = vi.hoisted(() => {
    const model = () => {
        const query = { setOptions: vi.fn(), select: vi.fn(), sort: vi.fn(), limit: vi.fn(), maxTimeMS: vi.fn(), lean: vi.fn(), exec: vi.fn(async (): Promise<unknown[]> => []) };
        for (const key of ['setOptions', 'select', 'sort', 'limit', 'maxTimeMS', 'lean'] as const) query[key].mockReturnValue(query);
        return { find: vi.fn((_filter: unknown) => query), query };
    };
    return { connect: vi.fn(async () => undefined), college: model(), ranking: model() };
});
vi.mock('@/db/connect', () => ({ connectToDatabase: mocks.connect }));
vi.mock('@/db/models/college.model', () => ({ College: mocks.college, Ranking: mocks.ranking }));

const actor = { roles: ['content_editor'], permissions: ['college.read'] };
describe('read-only catalogue import review service', () => {
    beforeEach(() => vi.clearAllMocks());
    it('authorizes staff and catalogue scope before connecting', async () => {
        await expect(getImportReview({ roles: ['student'], permissions: ['college.read'] }, '1')).rejects.toThrow();
        await expect(getImportReview({ ...actor, permissions: [] }, '1')).rejects.toThrow();
        expect(mocks.connect).not.toHaveBeenCalled();
    });
    it('uses bounded all-status identity projections and does not expose raw notes', async () => {
        const source = selectedCohort('1').institutions[0];
        mocks.college.query.exec.mockResolvedValueOnce([{
            _id: 'abcdef0123456789abcdef01', name: source.name, slug: expectedCollegeSlug(source), cityName: source.city, stateName: source.state,
            status: 'archived', isDeleted: true, dataSourceNote: 'private test note (' + source.sourceId + ')',
        }]);
        const report = await getImportReview(actor, '1');
        expect(report?.counts).toEqual({ existing: 1, missing: 23, conflict: 0 });
        expect(mocks.college.query.setOptions).toHaveBeenCalledWith({ includeDeleted: true });
        expect(mocks.college.query.select).toHaveBeenCalledWith('_id name slug cityName stateName status isDeleted dataSourceNote');
        expect(mocks.college.query.limit).toHaveBeenCalledWith(5001);
        expect(mocks.ranking.query.limit).toHaveBeenCalledWith(5001);
        expect(mocks.college.query.maxTimeMS).toHaveBeenCalledWith(4000);
        expect(mocks.ranking.query.maxTimeMS).toHaveBeenCalledWith(4000);
        expect(JSON.stringify(report)).not.toContain('private test note');
        expect(report?.rows[0].matched[0].deleted).toBe(true);
    });
    it('does not label an overflow or outage as missing', async () => {
        mocks.college.query.exec.mockResolvedValueOnce(Array.from({ length: 5001 }, () => ({ _id: 'x' })));
        expect(await getImportReview(actor, '1')).toBeNull();
        expect(mocks.ranking.find).not.toHaveBeenCalled();
        mocks.ranking.query.exec.mockRejectedValueOnce(new Error('timeout'));
        expect(await getImportReview(actor, '1')).toBeNull();
        mocks.connect.mockRejectedValueOnce(new Error('offline'));
        expect(await getImportReview(actor, '1')).toBeNull();
    });
});
