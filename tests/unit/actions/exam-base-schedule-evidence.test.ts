import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({require:vi.fn(),read:vi.fn(),batch:vi.fn(),create:vi.fn(),write:vi.fn(),bulk:vi.fn(),audit:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermission:mocks.require}));
vi.mock('@/db/repositories/admin.repository',async(load)=>({
    ...(await load<Record<string,unknown>>()),findAdminDocById:mocks.read,findAdminMutationDocs:mocks.batch,createAdminDoc:mocks.create,setAdminDocValues:mocks.write,bulkSetAdminDocValues:mocks.bulk,
}));
vi.mock('next/cache',()=>({revalidatePath:vi.fn(),updateTag:vi.fn(),unstable_cache:<T>(fn:T)=>fn}));
vi.mock('@/services/audit.service',()=>({recordAudit:mocks.audit}));
vi.mock('@/lib/counselling/appointment-dispatch-after',()=>({scheduleAppointmentConfirmationDispatch:vi.fn()}));
import { createResourceAction,updateResourceAction,bulkStatusAction,restoreResourceAction } from '@/actions/admin/crud.actions';
import { updateResourceDoc } from '@/services/admin/crud.service';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { baseExamSourceFingerprint } from '@/lib/exam-base-schedule';
const id='507f1f77bcf86cd799439011', actorId='507f1f77bcf86cd799439012';
const actor={id:actorId,roles:['exam_manager'],permissions:['exam.manage','exam.read'],name:'Editor',email:'editor@example.invalid'};
const start=new Date('2027-01-05'),end=new Date('2027-01-10');
const form={name:'Other Exam',shortName:'OTHER',slug:'other-exam',conductingBody:'Issuer',officialWebsite:'https://issuer.edu.in/',level:'National',category:'Engineering',examYear:2027,registrationStart:start,registrationEnd:end,status:'published'};
const evidence={scheduleSourceUrl:'https://issuer.edu.in/notice.pdf',scheduleSourceRetrievedAt:new Date('2026-01-01'),scheduleSourceNote:'Exact issuer notice for registration dates.'};
const reviewed={...form,...evidence,_id:id,scheduleSourceFingerprint:baseExamSourceFingerprint({...form,...evidence})};
beforeEach(()=>{
    mocks.require.mockResolvedValue(actor);mocks.read.mockResolvedValue({...form,_id:id});mocks.batch.mockResolvedValue([{...form,_id:id,status:'draft'}]);mocks.create.mockResolvedValue({_id:id,shortName:'OTHER'});mocks.write.mockResolvedValue(true);mocks.bulk.mockResolvedValue(1);
});
describe('generic Exam publishing evidence boundary',()=>{
    it('rejects missing issuer evidence, reversed dates, credential links and unbound bulk/restore before any write',async()=>{
        expect(await createResourceAction('exams',form)).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await createResourceAction('exams',{...form,...evidence,registrationStart:end,registrationEnd:start})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await createResourceAction('exams',{...form,...evidence,scheduleSourceUrl:'https://issuer.edu.in/?token=secret'})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await updateResourceAction('exams',id,{...form,registrationEnd:new Date('2027-01-11')})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await bulkStatusAction('exams',{ids:[id],status:'published'})).toMatchObject({ok:false,code:'CONFLICT'});
        mocks.read.mockResolvedValue({...form,_id:id,isDeleted:true});
        expect(await restoreResourceAction('exams',id)).toMatchObject({ok:false,code:'CONFLICT'});
        expect(mocks.create).not.toHaveBeenCalled();expect(mocks.write).not.toHaveBeenCalled();expect(mocks.bulk).not.toHaveBeenCalled();expect(mocks.audit).not.toHaveBeenCalled();
    });
    it('publishes source-linked dates, preserves unchanged legacy values and checks exact prior snapshot on correction',async()=>{
        expect(await createResourceAction('exams',{...form,...evidence})).toMatchObject({ok:true});
        expect(mocks.create).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({scheduleSourceFingerprint:expect.stringMatching(/^[a-f0-9]{64}$/)}));
        expect(await updateResourceAction('exams',id,{...form,name:'Metadata correction'})).toMatchObject({ok:true});
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('scheduleSourceFingerprint');
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('registrationEnd');
        mocks.read.mockResolvedValue(reviewed);
        const newDate=new Date('2027-01-11');
        await expect(updateResourceDoc(ADMIN_RESOURCES.exams,id,{registrationEnd:newDate,scheduleSourceNote:'Issuer extension notice for registration end.'},actor)).resolves.toMatchObject({id});
        expect(mocks.write).toHaveBeenLastCalledWith(expect.anything(),id,expect.objectContaining({registrationEnd:newDate,scheduleSourceFingerprint:expect.stringMatching(/^[a-f0-9]{64}$/)}),expect.objectContaining({guard:expect.objectContaining({registrationEnd:end,scheduleSourceFingerprint:reviewed.scheduleSourceFingerprint,examYear:2027,scheduleSourceUrl:evidence.scheduleSourceUrl,status:'published'})}));
    });
});
