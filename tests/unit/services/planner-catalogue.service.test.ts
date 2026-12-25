import { beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPlannerCatalogue } from '@/services/planner-catalogue.service';

const mocks = vi.hoisted(() => ({ colleges: vi.fn(), aggregate: vi.fn() }));
vi.mock('@/db/repositories/college.repository', () => ({ getCollegesBySlugs: mocks.colleges }));
vi.mock('@/db/repositories/base.repository', () => ({ aggregateLean: mocks.aggregate }));

beforeEach(() => {
    vi.resetAllMocks();
    mocks.colleges.mockResolvedValue([
        { _id: 'public-id', name: 'Public college', slug: 'published', cityName: 'Pune', stateName: 'Maharashtra', isVerified: false },
        { _id: 'demo-id', name: 'Demo college', slug: 'demo-college', cityName: 'Pune', stateName: 'Maharashtra', isVerified: true,
            dataSourceNote: 'Demonstration data' },
    ]);
    const evidence = { sourceId: 'reviewed-01', programmeSourceUrl: 'https://institution.edu.in/programmes',
        admissionsUrl: 'https://institution.edu.in/admissions', retrievedOn: '2026-12-25' };
    mocks.aggregate.mockResolvedValue([{
        _id: 'public-id',
        programmes: [
            { ...evidence, courseName: 'B.Tech' },
            { ...evidence, courseName: 'B.Tech' },
            { ...evidence, courseName: 'MBA' },
            { courseName: 'Unverified programme' },
            { ...evidence, courseName: 'Demo programme', sourceId: 'demo-seed' },
            { ...evidence, courseName: 'Placeholder programme', programmeSourceUrl: 'https://example.org/' },
            { ...evidence, courseName: 'No URL programme', admissionsUrl: 'javascript:alert(1)' },
        ],
    }]);
});

describe('planner public catalogue service', () => {
    it('preserves requested order, excludes demos and provides source-linked programme titles without personal or official date data', async () => {
        const result = await loadPlannerCatalogue(['demo-college', 'published', 'missing', 'published']);
        expect(result).toEqual({
            colleges: [{ slug: 'published', name: 'Public college', location: 'Pune, Maharashtra', programmes: ['B.Tech', 'MBA'] }],
            missingCount: 2,
        });
        expect(mocks.colleges).toHaveBeenCalledWith(['demo-college', 'published', 'missing'], expect.objectContaining({ name: 1, slug: 1 }));
        const pipeline = mocks.aggregate.mock.calls[0][1];
        expect(pipeline).toContainEqual({ $match: { 'canonical.0': { $exists: true } } });
        expect(pipeline).toContainEqual({ $lookup: expect.objectContaining({ pipeline: [{ $match: { status: 'published', isDeleted: { $ne: true } } }, { $project: { _id: 1 } }, { $limit: 1 }] }) });
        expect(pipeline[0].$match).toMatchObject({ college: { $in: ['public-id'] }, status: 'active' });
    });

    it('does not query invalid or unavailable catalogue identifiers', async () => {
        expect(await loadPlannerCatalogue(['../admin'])).toEqual({ colleges: [], missingCount: 0 });
        expect(mocks.colleges).not.toHaveBeenCalled();
        mocks.colleges.mockResolvedValueOnce([]);
        expect(await loadPlannerCatalogue(['missing'])).toEqual({ colleges: [], missingCount: 1 });
        expect(mocks.aggregate).not.toHaveBeenCalled();
    });
});
