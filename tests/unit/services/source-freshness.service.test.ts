import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getSourceFreshness, buildSourceFreshnessPipeline, permittedSourceFamilies } from '@/services/admin/source-freshness.service';
import { SOURCE_FAMILIES, SOURCE_SCAN_LIMIT } from '@/lib/admin/source-freshness';

const mocks = vi.hoisted(() => {
    const model = () => {
        const exec = vi.fn(async (): Promise<unknown[]> => []);
        const option = vi.fn(() => ({ exec }));
        return { aggregate: vi.fn((_pipeline: unknown) => ({ option })), option, exec };
    };
    return { connect: vi.fn(async () => undefined), models: { CollegeCourse: model(), Ranking: model(), ExamDate: model(), Scholarship: model(), LoanProvider: model() } };
});
vi.mock('@/db/connect', () => ({ connectToDatabase: mocks.connect, mongoose: { models: mocks.models } }));
vi.mock('@/db/models/college.model', () => ({}));
vi.mock('@/db/models/exam.model', () => ({}));
vi.mock('@/db/models/finance.model', () => ({}));

const actor = { roles: ['content_editor'], permissions: ['college.read'] };
const now = new Date('2026-12-25T20:00:00Z');
const query = { family: 'programmes' as const, q: '', page: 1, filter: 'review' as const };

describe('source freshness service', () => {
    beforeEach(() => { vi.clearAllMocks(); for (const model of Object.values(mocks.models)) model.exec.mockResolvedValue([]); });
    it('enforces staff and exact family scope before reading', async () => {
        await expect(getSourceFreshness({ roles: ['student'], permissions: ['college.read'] }, query, now)).rejects.toThrow();
        await expect(getSourceFreshness(actor, { ...query, family: 'lenders' }, now)).rejects.toThrow();
        expect(mocks.connect).not.toHaveBeenCalled();
        expect(permittedSourceFamilies(actor).map(item => item.key)).toEqual(['programmes', 'fees', 'rankings']);
    });

    it('reports only bounded inspected records, paginates and excludes raw notes', async () => {
        mocks.models.CollegeCourse.exec.mockResolvedValueOnce(Array.from({ length: SOURCE_SCAN_LIMIT + 1 }, (_, i) => ({
            _id: String(i), title: 'Programme ' + i, status: 'active', retrieval: '2025-12-25',
            sources: [{ label: 'Programme source', value: 'https://institute.edu/programme' }],
            admissionKnown: false, notePresent: false, rawPrivateNote: 'do-not-return',
        })));
        const report = await getSourceFreshness(actor, query, now);
        expect(report).toMatchObject({ inspected: SOURCE_SCAN_LIMIT, truncated: true, matches: SOURCE_SCAN_LIMIT,
            counts: { review: SOURCE_SCAN_LIMIT, overdue: SOURCE_SCAN_LIMIT, undated: 0, all: SOURCE_SCAN_LIMIT, 'no-gaps': 0 } });
        expect(report?.rows).toHaveLength(20);
        expect(JSON.stringify(report)).not.toContain('do-not-return');
        expect(mocks.models.CollegeCourse.option).toHaveBeenCalledWith({ maxTimeMS: 4000, allowDiskUse: false });
        expect(mocks.models.Ranking.aggregate).not.toHaveBeenCalled();
    });

    it('returns null rather than zeros on query outage', async () => {
        mocks.models.CollegeCourse.exec.mockRejectedValueOnce(new Error('timeout'));
        expect(await getSourceFreshness(actor, query, now)).toBeNull();
    });

    it('restricts exam/scholarship scope to non-past dated or undated rows and escapes bounded search', () => {
        const exam = SOURCE_FAMILIES.find(item => item.key === 'exam-dates')!;
        const pipeline = buildSourceFreshnessPipeline(exam, { ...query, family: 'exam-dates', q: 'test.*' }, now);
        expect(pipeline[0]).toEqual({ $match: { $and: [
            { status: 'active', isDeleted: { $ne: true } },
            { $or: [{ startDate: { $gte: new Date('2026-12-25T18:30:00Z') } }, { endDate: { $gte: new Date('2026-12-25T18:30:00Z') } }, { startDate: { $not: { $type: 'date' } } }] },
            { $or: [{ examShortName: /test\.\*/i }, { event: /test\.\*/i }] },
        ] } });
        expect(pipeline).toContainEqual({ $limit: SOURCE_SCAN_LIMIT + 1 });
        const fee = buildSourceFreshnessPipeline(SOURCE_FAMILIES.find(item => item.key === 'fees')!, { ...query, family: 'fees' }, now);
        expect(JSON.stringify(fee)).toContain('"$slice"');
        expect(JSON.stringify(fee)).not.toContain('"amount"');
    });
});
