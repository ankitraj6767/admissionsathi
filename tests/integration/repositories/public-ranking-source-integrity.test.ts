import { Types } from 'mongoose';
import { describe,expect,it } from 'vitest';
import { Ranking } from '@/db/models/college.model';
import { listCollegeRankings } from '@/db/repositories/college.repository';
describe('rank source scope grouping (ephemeral Mongo only)',()=>{
    it('keeps distinct publishers/categories/years while hiding active duplicates and unrelated or private rows',async()=>{
        const college=new Types.ObjectId();
        const row=(publisher:string,categoryName:string,year:number,rank:number,status='active',isDeleted=false)=>({_id:new Types.ObjectId(),college,collegeName:'Example College',publisher,categoryName,year,rank,status,isDeleted,sourceUrl:`https://www.nirfindia.org/Rankings/${year}/${categoryName}Ranking.html`,sourceRetrievedAt:new Date('2025-12-26'),sourceNote:'private fixture'});
        await Ranking.collection.insertMany([
            row('NIRF','Engineering',2025,12),row('nirf','engineering',2025,43),
            row('NIRF','College',2025,9),row('NIRF','College',2025,100,'archived'),row('NIRF','College',2025,200,'active',true),
            row('NIRF','Engineering',2024,11),row('Other','Engineering',2025,7),
            row('NIRF (demonstration data)','Engineering',2025,1),
            {...row('Unrelated','Engineering',2025,1),college:new Types.ObjectId()},
        ] as never[]);
        const results=await listCollegeRankings(String(college),'Example College');
        expect(results).toHaveLength(4);
        expect(results.find(r=>r.categoryName.toLowerCase()==='engineering'&&r.year===2025&&r.publisher.toLowerCase()==='nirf')).toMatchObject({state:'multiple',rank:null,sourceKind:'none'});
        expect(results.find(r=>r.categoryName==='College')).toMatchObject({rank:9,sourceKind:'official-table',sourceUrl:'https://www.nirfindia.org/Rankings/2025/CollegeRanking.html'});
        expect(results.find(r=>r.year===2024)).toMatchObject({rank:11});
        for(const row of results)expect(row).not.toHaveProperty('sourceNote');
    });
});
