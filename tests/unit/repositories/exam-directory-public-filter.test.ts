import { beforeEach,describe,expect,it,vi } from 'vitest';
import { listExams,listPublishedExamYears } from '@/db/repositories/exam.repository';
const mocks=vi.hoisted(()=>({paginate:vi.fn(),aggregate:vi.fn()}));
vi.mock('@/db/repositories/base.repository',async original=>({...await original<typeof import('@/db/repositories/base.repository')>(),paginate:mocks.paginate,aggregateLean:mocks.aggregate}));
beforeEach(()=>{mocks.paginate.mockReset().mockResolvedValue({items:[],total:0});mocks.aggregate.mockReset().mockResolvedValue([{_id:2027},{_id:2026},{_id:2026.5}]);});
describe('exam public directory scope',()=>{
    it('reads published nondeleted exact year/category, no broader invalid scope',async()=>{
        await listExams({category:'Engineering',year:2027,page:1,pageSize:12});
        expect(mocks.paginate.mock.calls[0][1].filter).toMatchObject({status:'published',isDeleted:{$ne:true},category:'Engineering',examYear:2027,$expr:{$isNumber:'$examYear'}});
        mocks.paginate.mockClear();
        expect(await listExams({unresolvedFilters:['year'],page:3})).toMatchObject({items:[],total:0,page:3});
        expect(await listExams({year:2027.5})).toMatchObject({items:[],total:0});
        expect(mocks.paginate).not.toHaveBeenCalled();
    });
    it('gets actual bounded public cycle years and ignores malformed fractional values',async()=>{
        expect(await listPublishedExamYears()).toEqual([2027,2026]);
        const pipeline=mocks.aggregate.mock.calls[0][1];
        expect(pipeline[0].$match).toMatchObject({status:'published',isDeleted:{$ne:true},examYear:{$type:'number',$gte:2000,$lte:2100},$expr:{$isNumber:'$examYear'}});
        expect(pipeline.at(-1)).toEqual({$limit:24});
    });
});
