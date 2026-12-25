import { describe,expect,it,vi } from 'vitest';
const read=vi.hoisted(()=>vi.fn(async()=>[] as unknown[]));
vi.mock('@/db/repositories/base.repository',()=>({aggregateLean:read,findLean:vi.fn(),findOneLean:vi.fn(),countDocs:vi.fn(),paginate:vi.fn(),distinctLean:vi.fn(),listSlugRows:vi.fn()}));
import { listCollegeRankings } from '@/db/repositories/college.repository';
const id='000000000000000000000001';
describe('rank scope before limit',()=>{
    it('uses exact linked scope, groups active nondeleted records before limit, then publishes only safe fields',async()=>{
        read.mockResolvedValueOnce([{_id:'rank',publisher:'NIRF',categoryName:'Engineering',year:2025,rank:8,count:2,collegeName:'Example College',sourceUrl:'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html'}]);
        const output=await listCollegeRankings(id,'Example College');
        expect(output[0]).toMatchObject({rank:null,state:'multiple',sourceKind:'none'});
        expect(output[0]).not.toHaveProperty('sourceUrl');
        const calls=read.mock.calls as unknown as Array<[unknown,Array<Record<string,unknown>>]>;
        const p=calls[0][1];
        expect(p[0].$match).toMatchObject({status:'active',isDeleted:{$ne:true},publisher:{$ne:'NIRF (demonstration data)'}});
        expect(p[1].$group).toMatchObject({_id:{publisher:{$toLower:{$trim:{input:'$publisher'}}},year:'$year',category:{$toLower:{$trim:{input:'$categoryName'}}}},count:{$sum:1}});
        expect(p[4]).toEqual({$limit:20});
        expect(p[5].$project).toMatchObject({sourceUrl:1,sourceRetrievedAt:1});
        expect(p[5].$project).not.toHaveProperty('sourceNote');
    });
    it('does not query invalid college refs',async()=>{
        read.mockClear();expect(await listCollegeRankings('not-id','Example College')).toEqual([]);expect(read).not.toHaveBeenCalled();
    });
});
