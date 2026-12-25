import { Types } from 'mongoose';
import { describe,expect,it } from 'vitest';
import { Exam } from '@/db/models/exam.model';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { updateResourceDoc,bulkUpdateStatus } from '@/services/admin/crud.service';
import { getExamBySlug,listExams } from '@/db/repositories/exam.repository';
import { getBaseExamScheduleEvidence } from '@/lib/exam-base-schedule';
const actor={id:String(new Types.ObjectId()),roles:['exam_manager'],permissions:['exam.manage','exam.read'],name:'Fixture',email:'fixture@example.invalid'};
const record={name:'Fixture exam',shortName:'FIXTURE',slug:'fixture-exam',conductingBody:'Issuer',officialWebsite:'https://issuer.edu.in/',level:'National',category:'Engineering',examYear:2027,status:'published',registrationEnd:new Date('2027-01-10')};
const evidence={scheduleSourceUrl:'https://issuer.edu.in/notice.pdf',scheduleSourceRetrievedAt:new Date('2026-01-01'),scheduleSourceNote:'Internal editor note covering exact schedule dates.'};
describe('real Mongo base schedule evidence (ephemeral only)',()=>{
    it('preserves legacy dates and binds new actual reviewed claim without exposing editor note',async()=>{
        const exam=await Exam.create(record),id=String(exam._id);
        expect(getBaseExamScheduleEvidence((await getExamBySlug(record.slug))!)).toBeNull();
        await expect(updateResourceDoc(ADMIN_RESOURCES.exams,id,{registrationEnd:new Date('2027-01-11')},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await updateResourceDoc(ADMIN_RESOURCES.exams,id,evidence,actor);
        const detail=(await getExamBySlug(record.slug))!;
        expect(detail).not.toHaveProperty('scheduleSourceNote');
        expect(getBaseExamScheduleEvidence(detail)).toMatchObject({url:evidence.scheduleSourceUrl,checkedOn:'2026-01-01'});
        const card=(await listExams({})).items[0];
        expect(card).not.toHaveProperty('scheduleSourceNote');
        expect(getBaseExamScheduleEvidence(card)).toMatchObject({url:evidence.scheduleSourceUrl});
        await expect(updateResourceDoc(ADMIN_RESOURCES.exams,id,{registrationEnd:new Date('2027-01-11')},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await updateResourceDoc(ADMIN_RESOURCES.exams,id,{registrationEnd:new Date('2027-01-11'),scheduleSourceNote:'Issuer extended registration until 11 Jan.'},actor);
        expect(getBaseExamScheduleEvidence((await getExamBySlug(record.slug))!)?.dates).toContainEqual({field:'registrationEnd',day:'2027-01-11'});
        // Simulate a legacy direct import changing the date without evidence.
        await Exam.collection.updateOne({_id:exam._id},{$set:{registrationEnd:new Date('2027-01-12')}});
        expect(getBaseExamScheduleEvidence((await getExamBySlug(record.slug))!)).toBeNull();
    });
    it('requires individual source review for a new dated draft before bulk publication',async()=>{
        const exam=await Exam.create({...record,slug:'draft-fixture-exam',status:'draft',...evidence}),id=String(exam._id);
        await expect(bulkUpdateStatus(ADMIN_RESOURCES.exams,[id],'published',actor)).rejects.toMatchObject({code:'CONFLICT'});
        await updateResourceDoc(ADMIN_RESOURCES.exams,id,{status:'published'},actor);
        expect(getBaseExamScheduleEvidence((await getExamBySlug('draft-fixture-exam'))!)).not.toBeNull();
    });
});
