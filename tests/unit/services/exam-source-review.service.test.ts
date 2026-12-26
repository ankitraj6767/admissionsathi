import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EXAM_SOURCE_ROWS } from '@/lib/admin/exam-source-review';
import { getExamSourceReview } from '@/services/admin/exam-source-review.service';

const mocks = vi.hoisted(() => {
    const exam = { option: vi.fn(), exec: vi.fn(async (): Promise<unknown[]> => []) };
    exam.option.mockReturnValue(exam);
    const date = { select: vi.fn(), sort: vi.fn(), limit: vi.fn(), maxTimeMS: vi.fn(), lean: vi.fn(), exec: vi.fn(async (): Promise<unknown[]> => []) };
    for (const key of ['select','sort','limit','maxTimeMS','lean'] as const) date[key].mockReturnValue(date);
    return { exam, date, aggregate: vi.fn(() => exam), find: vi.fn(() => date), connect: vi.fn(async () => undefined) };
});
vi.mock('@/db/connect', () => ({ connectToDatabase: mocks.connect }));
vi.mock('@/db/models/exam.model', () => ({ Exam: { aggregate: mocks.aggregate }, ExamDate: { find: mocks.find } }));

const actor = { roles: ['exam_manager'], permissions: ['exam.read'] };
describe('bounded official exam review service', () => {
    beforeEach(() => vi.clearAllMocks());

    it('fails closed before any connection for non-staff or missing exam.read', async () => {
        await expect(getExamSourceReview({ roles: ['student'], permissions: ['exam.read'] })).rejects.toThrow();
        await expect(getExamSourceReview({ ...actor, permissions: ['college.read'] })).rejects.toThrow();
        expect(mocks.connect).not.toHaveBeenCalled();
        expect(mocks.aggregate).not.toHaveBeenCalled();
    });

    it('uses bounded all-status projections and deterministic date queries, without returning stored raw fields', async () => {
        const source = EXAM_SOURCE_ROWS[0]!;
        mocks.exam.exec.mockResolvedValueOnce([{ row: { _id: source.expectedExamId, slug: source.slug, name: 'Private raw value', status: 'archived', isDeleted: true } }]);
        const report = await getExamSourceReview(actor);
        expect(report?.stored).toBe(1);
        expect(report?.published).toBe(0);
        expect(report?.counts.review).toBe(1);
        expect(JSON.stringify(report)).not.toContain('Private raw value');
        expect(mocks.aggregate).toHaveBeenCalledWith(expect.arrayContaining([
            { $limit: 5001 },
            { $project: expect.objectContaining({ slug: 1, 'slugHistory.slug': 1, status: 1, isDeleted: 1 }) },
        ]));
        const pipeline = JSON.stringify(mocks.aggregate.mock.calls);
        expect(pipeline).not.toContain('overviewHtml');
        expect(pipeline).not.toContain('deletedBy');
        expect(pipeline).not.toContain('email');
        expect(mocks.exam.option).toHaveBeenCalledWith({ maxTimeMS: 4000 });
        expect(mocks.date.select).toHaveBeenCalledWith('_id exam');
        expect(mocks.date.limit).toHaveBeenCalledWith(2001);
        expect(mocks.date.maxTimeMS).toHaveBeenCalledWith(4000);
        expect(mocks.find).toHaveBeenCalledOnce();
        const dateFilter = mocks.find.mock.calls[0] as unknown as [{ $or: [{ exam: { $in: unknown[] } }, { _id: { $in: unknown[] } }] }];
        expect(dateFilter[0].$or[0].exam.$in).toHaveLength(EXAM_SOURCE_ROWS.length);
        expect(dateFilter[0].$or[1]._id.$in).toHaveLength(EXAM_SOURCE_ROWS.reduce((n,row)=>n+row.calendarMilestones,0));
    });

    it('never labels incomplete or failed database reads as missing', async () => {
        mocks.exam.exec.mockResolvedValueOnce(Array.from({ length: 5001 }, () => ({ row: {} })));
        expect(await getExamSourceReview(actor)).toBeNull();
        mocks.exam.exec.mockResolvedValueOnce([{ row: null }]);
        expect(await getExamSourceReview(actor)).toBeNull();
        mocks.date.exec.mockResolvedValueOnce(Array.from({ length: 2001 }, () => ({})));
        expect(await getExamSourceReview(actor)).toBeNull();
        mocks.date.exec.mockRejectedValueOnce(new Error('timeout'));
        expect(await getExamSourceReview(actor)).toBeNull();
        mocks.connect.mockRejectedValueOnce(new Error('connection unavailable'));
        expect(await getExamSourceReview(actor)).toBeNull();
    });
});
