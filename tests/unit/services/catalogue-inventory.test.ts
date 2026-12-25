import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getCatalogueInventory } from '@/services/admin/catalogue-inventory.service';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { DEMO_COLLEGE_SLUGS } from '@/config/demo-catalog';

const mocks = vi.hoisted(() => {
    const mockModel = () => {
        const exec = vi.fn(async (): Promise<unknown[]> => [{ totals: [], queue: [] }]);
        const option = vi.fn(() => ({ exec }));
        return { aggregate: vi.fn((_pipeline: unknown) => ({ option })), exec, option };
    };
    return { connect: vi.fn(async () => undefined), college: mockModel(), programmes: mockModel(), rankings: mockModel(), exams: mockModel(), scholarships: mockModel() };
});
vi.mock('@/db/connect', () => ({ connectToDatabase: mocks.connect }));
vi.mock('@/db/models/college.model', () => ({ College: mocks.college, CollegeCourse: mocks.programmes, Ranking: mocks.rankings }));
vi.mock('@/db/models/exam.model', () => ({ ExamDate: mocks.exams }));
vi.mock('@/db/models/finance.model', () => ({ Scholarship: mocks.scholarships }));

const actor = { roles: ['content_editor'], permissions: ['college.read'] };
const now = new Date('2026-12-25T16:00:00Z');

describe('catalogue evidence inventory', () => {
    beforeEach(() => vi.clearAllMocks());

    it('rejects non-staff and missing college scope before connecting', async () => {
        await expect(getCatalogueInventory({ roles: ['student'], permissions: ['college.read'] })).rejects.toThrow();
        await expect(getCatalogueInventory({ ...actor, permissions: [] })).rejects.toThrow();
        expect(mocks.connect).not.toHaveBeenCalled();
    });

    it('reads only authorized resource families and bounds each queue and aggregate', async () => {
        const result = await getCatalogueInventory(actor, now);
        expect(result.map(section => section.key)).toEqual(['institutions', 'programmes', 'rankings']);
        for (const model of [mocks.college, mocks.programmes, mocks.rankings]) {
            expect(model.aggregate).toHaveBeenCalledTimes(1);
            expect(model.option).toHaveBeenCalledWith({ maxTimeMS: 3500 });
            const pipeline = model.aggregate.mock.calls[0][0];
            expect(pipeline).toEqual(expect.arrayContaining([
                { $match: { status: expect.stringMatching(/^(published|active)$/), isDeleted: { $ne: true } } },
                { $facet: expect.objectContaining({ queue: expect.arrayContaining([{ $limit: 6 }, { $project: { _id: 1, title: 1, flags: 1 } }]) }) },
            ]));
        }
        expect(mocks.exams.aggregate).not.toHaveBeenCalled();
        expect(mocks.scholarships.aggregate).not.toHaveBeenCalled();
        expect(result.every(section => section.report?.total === 0)).toBe(true);
    });

    it('separates real totals, unavailable and exact marker signals without returning private fields', async () => {
        mocks.college.exec.mockResolvedValueOnce([{ totals: [{ total: 14, needsReview: 8, sampleMarked: 2 }], queue: [
            { _id: 'one', title: 'Institution · City', flags: { sampleMarked: true }, sourceNote: 'private-test-note', contact: 'private-test-contact' },
        ] }]);
        mocks.programmes.exec.mockRejectedValueOnce(new Error('timeout'));
        const result = await getCatalogueInventory({ ...actor, permissions: [...actor.permissions, 'exam.read', 'scholarship.manage'] }, now);
        expect(result).toHaveLength(5);
        expect(result[0].report).toMatchObject({
            total: 14, needsReview: 8,
            queue: [{ id: 'one', title: 'Institution · City', href: '/admin/colleges/one', flags: ['Exact original demonstration identity + notice'] }],
        });
        expect(result[0].report?.gaps.find(gap => gap.key === 'sampleMarked')?.count).toBe(2);
        expect(result[1].report).toBeNull();
        expect(result[2].report?.total).toBe(0);
        expect(JSON.stringify(result)).not.toContain('private-test');
        const collegePipeline = mocks.college.aggregate.mock.calls[0][0];
        expect(collegePipeline).toEqual(expect.arrayContaining([
            { $project: expect.objectContaining({ flags: expect.objectContaining({ sampleMarked: { $and: [
                { $in: ['$slug', DEMO_COLLEGE_SLUGS] }, { $eq: ['$dataSourceNote', DEMO_DATA_NOTICE] },
            ] } }) }) },
        ]));
        expect(JSON.stringify(mocks.rankings.aggregate.mock.calls[0][0])).toContain('NIRF (demonstration data)');
        expect(JSON.stringify(mocks.scholarships.aggregate.mock.calls[0][0])).toContain('https://example.org/apply');
    });

    it('reports all scoped categories unavailable after connection failure without calling aggregate', async () => {
        mocks.connect.mockRejectedValueOnce(new Error('offline'));
        const result = await getCatalogueInventory(actor, now);
        expect(result).toHaveLength(3);
        expect(result.every(section => section.report === null)).toBe(true);
        expect(mocks.college.aggregate).not.toHaveBeenCalled();
    });
});
