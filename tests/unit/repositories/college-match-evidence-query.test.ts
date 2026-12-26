import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ aggregate: vi.fn() }));
vi.mock('@/db/repositories/base.repository', () => ({ aggregateLean: m.aggregate }));
vi.mock('@/db/models/college.model', () => ({ College: {} }));
vi.mock('@/db/models/course.model', () => ({ CourseCategory: { collection: { name: 'courseCategories' } } }));
vi.mock('@/db/models/geo.model', () => ({ City: { collection: { name: 'cities' } }, State: { collection: { name: 'states' } } }));
import { listMatchedColleges } from '@/db/repositories/college-match.repository';
import { ANNUAL_FEE_VERIFICATION, FEE_SOURCE_REJECTION, MATCH_PAGE_SIZE } from '@/lib/college-match';

beforeEach(() => { vi.resetAllMocks(); m.aggregate.mockResolvedValue([{ items: [], count: [{ total: 7 }] }]); });
describe('Tuition evidence ordering uses shared source guard', () => {
    it('uses exact explicit source regex, same rejection predicates and non-excluding budget order in Mongo', async () => {
        expect(await listMatchedColleges({ annualBudget: 0 }, 2)).toEqual({ items: [], total: 7 });
        const pipeline = m.aggregate.mock.calls[0][1];
        const predicates = pipeline[1].$set._matchFeeVerified.$and;
        expect(predicates).toContainEqual({ $regexMatch: { input: { $cond: [{ $eq: [{ $type: '$dataSourceNote' }, 'string'] }, '$dataSourceNote', ''] }, regex: ANNUAL_FEE_VERIFICATION } });
        expect(predicates).toContainEqual({ $not: [{ $regexMatch: { input: { $cond: [{ $eq: [{ $type: '$dataSourceNote' }, 'string'] }, '$dataSourceNote', ''] }, regex: FEE_SOURCE_REJECTION } }] });
        expect(predicates).toContainEqual({ $in: [{ $type: '$feeRange.min' }, ['int', 'long', 'double']] });
        expect(pipeline[2].$set._matchBudgetOrder.$switch.default).toBe(2);
        expect(pipeline[3].$sort).toEqual({ _matchBudgetOrder: 1, name: 1, _id: 1 });
        expect(pipeline[4].$facet.items[0]).toEqual({ $skip: MATCH_PAGE_SIZE });
        expect(pipeline[4].$facet.items[1]).toEqual({ $limit: MATCH_PAGE_SIZE });
        expect(pipeline[0].$match).not.toHaveProperty('feeRange');
    });
    it('keeps alphabetical browse when there is no budget preference', async () => {
        await listMatchedColleges({ annualBudget: null }, 1);
        const pipeline = m.aggregate.mock.calls[0][1];
        expect(pipeline[1]).toEqual({ $sort: { name: 1, _id: 1 } });
    });
});
