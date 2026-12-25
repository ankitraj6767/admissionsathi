import { expect,it,vi } from 'vitest';
import { Types } from 'mongoose';
const mocks=vi.hoisted(()=>({aggregate:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/base.repository',async(original)=>({...await original<typeof import('@/db/repositories/base.repository')>(),aggregateLean:mocks.aggregate}));
import { aggregateDirectoryReviewRatings } from '@/db/repositories/content.repository';
it('groups scalar approved non-demo review ratings and public parent identity for at most 24 displayed colleges',async()=>{
    const ids=Array.from({length:25},()=>new Types.ObjectId().toString());
    await aggregateDirectoryReviewRatings(ids);
    const pipeline=mocks.aggregate.mock.calls[0][1];
    expect(pipeline[0].$match).toMatchObject({college:{$in:ids.slice(0,24).map(id=>new Types.ObjectId(id))},moderationStatus:'approved',isDeleted:{$ne:true},$nor:expect.any(Array),'ratings.overall':{$type:'number',$gte:1,$lte:5},$expr:{$isNumber:'$ratings.overall'}});
    expect(pipeline[1].$project).toEqual({college:1,'ratings.overall':1});
    expect(pipeline[2].$lookup.pipeline[0].$match).toEqual({status:'published',isDeleted:{$ne:true}});
    expect(pipeline.at(-1)).toEqual({$group:{_id:'$college',count:{$sum:1},average:{$avg:'$ratings.overall'}}});
});
