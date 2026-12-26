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
            { $project: { 'contact.website': 1, ownership: 1 } },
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

describe('linked course curriculum source projection', () => {
    it('only emits reviewed curriculum evidence for an exact active programme and public institution identity', async () => {
        const { validateProgrammeReferences } = await import('@/lib/programme-reference-fallback');
        const { default: p1 } = await import('../../../data/verified/programmes-1.json');
        const { default: p2 } = await import('../../../data/verified/programmes-2.json');
        const { default: p3 } = await import('../../../data/verified/programmes-3.json');
        const { default: manifest } = await import('../../../data/verified/programme-curriculum-sources-1.json');
        const source = manifest.rows[0]!;
        const i = validateProgrammeReferences([p1, p2, p3]).find(row => row.sourceId === source.sourceId)!;
        const institution = {
            _id: 'college-id', name: i.institutionName, slug: 'exact', cityName: i.city, stateName: i.state,
            status: 'published', isDeleted: false, contact: { website: i.officialWebsite },
            dataSourceNote: `Source (${i.sourceId}): ${i.rankingSource}. Identity reviewed.`,
        };
        const exact = { ...relation, institution, collegeName: institution.name, collegeSlug: institution.slug, courseName: source.programmeName,
            provenance: { sourceId: source.sourceId, programmeSourceUrl: source.programmeSourceUrl, retrievedOn: source.programmeRetrievedOn } };
        reads.aggregate.mockResolvedValue([exact]);
        expect(await listCourseCollegeFeeOptions(id, { curriculum: true })).toEqual([expect.objectContaining({
            curriculumReference: expect.objectContaining({ sourceUrl: source.sourceUrl, sourceKind: source.sourceKind, reviewedOn: manifest.retrievedOn }),
        })]);
        expect((await listCourseCollegeFeeOptions(id, { curriculum: true }))[0]).not.toHaveProperty('institution');
        expect((await listCourseCollegeFeeOptions(id))[0]).not.toHaveProperty('curriculumReference');
        for (const changed of [
            { ...exact, institution: { ...institution, cityName: 'Different campus' } },
            { ...exact, institution: { ...institution, isDeleted: true } },
            { ...exact, institution: { ...institution, dataSourceNote: 'Identity edited' } },
            { ...exact, provenance: { ...exact.provenance, programmeSourceUrl: 'https://wrong.example.edu/' } },
            { ...exact, provenance: { ...exact.provenance, retrievedOn: '2026-12-24' } },
        ]) {
            reads.aggregate.mockResolvedValue([changed]);
            expect((await listCourseCollegeFeeOptions(id, { curriculum: true }))[0]).not.toHaveProperty('curriculumReference');
        }
        reads.aggregate.mockResolvedValue([exact, exact]);
        expect((await listCourseCollegeFeeOptions(id, { curriculum: true })).every(row => !row.curriculumReference)).toBe(true);
    });
});
