import { beforeEach, describe, expect, it, vi } from 'vitest';
import first from '../../../data/verified/programme-fee-evidence-1.json';
import { listCourseCollegeFeeOptions } from '@/db/repositories/college.repository';

const reads = vi.hoisted(() => ({ aggregate: vi.fn() }));
vi.mock('@/db/repositories/base.repository', async (original) => ({
    ...await original<typeof import('@/db/repositories/base.repository')>(), aggregateLean: reads.aggregate,
}));

const fixture = first.rows[0];
const id = '0123456789abcdef01234567';
const college = {
    name: fixture.institutionName, slug: 'exact-college', cityName: fixture.city, stateName: fixture.state,
    dataSourceNote: 'Identity reviewed (' + fixture.sourceId + '), https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html. Reviewed.',
    contact: { website: 'https://www.iitm.ac.in/' },
};
const relation = {
    _id: id, college: 'college-id', collegeName: college.name, collegeSlug: college.slug,
    courseName: fixture.programmeName, status: 'active',
    provenance: { sourceId: fixture.sourceId, programmeSourceUrl: fixture.programmeSourceUrl },
    institution: college,
};
beforeEach(() => reads.aggregate.mockReset());

describe('bounded course programme examples', () => {
    it('joins active relation and public parent by actual id before limiting, then checks exact identity', async () => {
        reads.aggregate.mockResolvedValue([]);
        expect(await listCourseCollegeFeeOptions(id)).toEqual([]);
        const pipeline = reads.aggregate.mock.calls[0][1];
        expect(pipeline[0].$match.status).toBe('active');
        expect(String(pipeline[0].$match.course)).toBe(id);
        expect(pipeline[2].$lookup).toMatchObject({ localField: 'college', foreignField: '_id', pipeline: [
            { $match: { status: 'published', isDeleted: { $ne: true }, $nor: expect.any(Array) } },
            { $project: { 'contact.website': 1 } },
        ] });
        expect(pipeline[4].$match.$expr.$and).toEqual([
            { $eq: ['$collegeName', '$institution.name'] },
            { $eq: ['$collegeSlug', '$institution.slug'] },
        ]);
        expect(pipeline[5]).toEqual({ $limit: 10 });
        expect(pipeline[6].$project).toHaveProperty('courseName', 1);
        expect(pipeline[6].$project).not.toHaveProperty('eligibility');
    });

    it('returns exact reviewed fee schedule count only, preserving explicit deletion and mismatched source', async () => {
        reads.aggregate.mockResolvedValue([relation, { ...relation, feeEvidence: [] },
            { ...relation, provenance: { ...relation.provenance, programmeSourceUrl: 'https://iitm.ac.in/another' } },
            { ...relation, collegeSlug: 'mismatched' }, { ...relation, status: 'archived' }]);
        const result = await listCourseCollegeFeeOptions(id);
        expect(result.map(row => row.feeScheduleCount)).toEqual([1, 0, 0]);
        expect(result.every(row => !('institution' in row) && !('feeEvidence' in row))).toBe(true);
    });

    it('does not query malformed or missing course identifiers', async () => {
        expect(await listCourseCollegeFeeOptions('')).toEqual([]);
        expect(await listCourseCollegeFeeOptions('unrelated')).toEqual([]);
        expect(reads.aggregate).not.toHaveBeenCalled();
    });
});
