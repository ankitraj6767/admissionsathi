import { describe,expect,it,vi } from 'vitest';
const read=vi.hoisted(()=>vi.fn(async()=>[]));
vi.mock('@/db/repositories/base.repository',()=>({aggregateLean:read,findLean:vi.fn()}));
import { listHomeDateCards } from '@/db/repositories/home-card.repository';
import { Exam } from '@/db/models/exam.model';
describe('homepage active dates need a published exact parent',()=>{
    it('resolves a scalar dated event to a matching nondeleted published parent before limit and only projects public fields',async()=>{
        await listHomeDateCards(8);
        const calls=read.mock.calls as unknown as Array<[unknown, Array<Record<string,unknown>>]>;
        const pipeline=calls[0][1];
        expect(pipeline[0].$match).toMatchObject({status:'active',isDeleted:{$ne:true},startDate:{$gte:expect.any(Date)},$expr:{$and:expect.arrayContaining([{$eq:[{$type:'$exam'},'objectId']},{$eq:[{$type:'$startDate'},'date']},{$eq:[{$type:'$examShortName'},'string'] }])}});
        expect(pipeline[1]).toEqual({$sort:{startDate:1}});
        expect(pipeline[2].$lookup).toMatchObject({from:Exam.collection.name,localField:'exam',foreignField:'_id',let:{eventExamName:'$examShortName',eventExamYear:'$examYear'},pipeline:[{$match:{status:'published',isDeleted:{$ne:true},$expr:{$and:[{$eq:['$status','published']},{$eq:['$shortName','$$eventExamName']},{$eq:['$examYear','$$eventExamYear']}]}}},{$project:{_id:1}}]});
        expect(pipeline[3]).toEqual({$match:{'publicParent.0':{$exists:true}}});
        expect(pipeline[4]).toEqual({$limit:8});
        expect(pipeline[5].$project).not.toHaveProperty('publicParent');
        expect(pipeline[5].$project).not.toHaveProperty('sourceNote');
    });
    it('includes the current calendar day in India without changing the indexed start-date query shape',async()=>{
        vi.useFakeTimers();
        try{
            vi.setSystemTime(new Date('2026-12-26T06:45:00Z'));
            read.mockClear();
            await listHomeDateCards(4);
            const calls=read.mock.calls as unknown as Array<[unknown,Array<Record<string,unknown>>]>;
            expect(calls[0][1][0].$match).toMatchObject({startDate:{$gte:new Date('2026-12-25T18:30:00Z')}});
        }finally{vi.useRealTimers();}
    });
    it('bounds the final public result and performs no read for an invalid limit',async()=>{
        read.mockClear();
        expect(await listHomeDateCards(0)).toEqual([]);
        expect(await listHomeDateCards(Number.NaN)).toEqual([]);
        expect(await listHomeDateCards(Number.POSITIVE_INFINITY)).toEqual([]);
        expect(read).not.toHaveBeenCalled();
        await listHomeDateCards(5000);
        const calls=read.mock.calls as unknown as Array<[unknown,Array<Record<string,unknown>>]>;
        expect(calls[0][1][4]).toEqual({$limit:500});
    });
});
