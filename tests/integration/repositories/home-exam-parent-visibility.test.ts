import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { Exam, ExamDate } from '@/db/models/exam.model';
import { listHomeDateCards } from '@/db/repositories/home-card.repository';

describe('homepage date parent visibility (ephemeral Mongo only)',()=>{
    it('drops unpublished, deleted, orphan, identity/cycle mismatched and malformed events before limit',async()=>{
        const year=new Date().getUTCFullYear()+1;
        const parent=(shortName:string,status:unknown='published',isDeleted=false)=>({_id:new Types.ObjectId(),shortName,name:shortName,slug:shortName.toLowerCase(),examYear:year,status,isDeleted});
        const published=parent('Public'),draft=parent('PrivateDraft','draft'),scheduled=parent('PrivateScheduled','scheduled'),deleted=parent('PrivateDeleted','published',true),malformed=parent('MalformedParent',['published','draft']);
        await Exam.collection.insertMany([published,draft,scheduled,deleted,malformed] as never[]);
        const event=(exam:unknown,examShortName:string,event:string,offset:number,examYear:unknown=year)=>({_id:new Types.ObjectId(),exam,examShortName,event,examYear,status:'active',isDeleted:false,startDate:new Date(Date.now()+offset*86_400_000),sourceUrl:'https://issuer.edu.in/notice',sourceRetrievedAt:new Date(),sourceNote:'private editorial fixture'});
        await ExamDate.collection.insertMany([
            event(draft._id,draft.shortName,'Private draft',1),
            event(scheduled._id,scheduled.shortName,'Private scheduled',2),
            event(deleted._id,deleted.shortName,'Private deleted',3),
            event(new Types.ObjectId(),'Orphan','Private orphan',4),
            event(published._id,'Wrong','Wrong identity',5),
            event(published._id,published.shortName,'Wrong cycle',6,year-1),
            event([published._id],published.shortName,'Malformed array reference',7),
            event(malformed._id,malformed.shortName,'Malformed parent',8),
            {...event(published._id,published.shortName,'Malformed event status',9),status:['active','archived']},
            {...event(published._id,published.shortName,'Malformed event date',10),startDate:[new Date(Date.now()+10*86_400_000)]},
            {...event(published._id,published.shortName,'Hidden active date',11),isDeleted:true},
            event(published._id,published.shortName,'Current published event',12),
            event(published._id,published.shortName,'Later published event',13),
        ] as never[]);
        const first=await listHomeDateCards(1);
        expect(first.map(row=>row.event)).toEqual(['Current published event']);
        expect(first[0]).not.toHaveProperty('sourceNote');
        expect(first[0]).not.toHaveProperty('publicParent');
        expect((await listHomeDateCards(2)).map(row=>row.event)).toEqual(['Current published event','Later published event']);
    });
});
