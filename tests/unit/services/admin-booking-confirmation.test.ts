import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { buildResourceSchema, createResourceDoc, updateResourceDoc, bulkUpdateStatus, deleteResourceDoc } from '@/services/admin/crud.service';
import { resolvePermissions } from '@/lib/auth/rbac';

const id='6a647bb04a9a6303e5d22078', owner='6a647bb04a9a6303e5d22079';
const actor={id,name:'Admin',email:'admin@example.invalid',roles:['super_admin'],permissions:resolvePermissions(['super_admin'])};
const start=new Date('2090-01-01T05:00:00Z');
const values={studentName:'Student',phone:'9876500000',type:'general',mode:'Video Call',counsellor:owner,scheduledAt:start,durationMinutes:30,status:'confirmed',meetingLink:'https://meet.google.com/abc-defg-hij'};
const previous={...values,_id:id,status:'requested',source:'admin_manual',meetingLink:undefined,updatedAt:new Date('2026-12-25')};
const mocks=vi.hoisted(()=>({create:vi.fn(),read:vi.fn(),update:vi.fn(),bulk:vi.fn(),remove:vi.fn(),ref:vi.fn(),fence:vi.fn(),cancel:vi.fn(),enqueue:vi.fn(),assignable:vi.fn()}));
vi.mock('@/db/repositories/admin.repository',async(importOriginal)=>({
    ...(await importOriginal<Record<string,unknown>>()),createAdminDoc:mocks.create,findAdminDocById:mocks.read,setAdminDocValues:mocks.update,bulkSetAdminDocValues:mocks.bulk,deleteAdminDoc:mocks.remove,findAdminFieldValue:mocks.ref,
}));
vi.mock('@/db/repositories/booking-reservation.repository',async(importOriginal)=>({
    ...(await importOriginal<Record<string,unknown>>()),withConfirmedBookingReservation:mocks.fence,cancelLegacyAdminBookingNotices:mocks.cancel,
}));
vi.mock('@/db/repositories/appointment-notice.repository',()=>({enqueueReservedAppointmentNotices:mocks.enqueue}));
vi.mock('@/db/repositories/counsellor.repository',async original=>({...await original<Record<string,unknown>>(),getAssignableCounsellorById:mocks.assignable}));
const session={fakeTransaction:true};
beforeEach(()=>{
    mocks.read.mockResolvedValue(previous);
    mocks.create.mockResolvedValue({_id:id,reference:'BKTEST'});
    mocks.update.mockResolvedValue(true);mocks.remove.mockResolvedValue(true);
    mocks.ref.mockResolvedValue('Legacy name');
    mocks.assignable.mockResolvedValue({_id:owner,name:'Active counsellor'});mocks.cancel.mockResolvedValue(undefined);mocks.enqueue.mockResolvedValue({queued:0});
    mocks.fence.mockImplementation(async (_reservation:unknown,_id:unknown,operation:(session:unknown,name:string)=>Promise<unknown>)=>operation(session,'Active counsellor'));
});
describe('actual generic admin booking reservation boundaries',()=>{
    it('creates manual booking reference and writes newly confirmed booking inside counsellor transaction',async()=>{
        await expect(createResourceDoc(ADMIN_RESOURCES.counselling,values,actor)).resolves.toMatchObject({id});
        expect(mocks.fence).toHaveBeenCalledWith(expect.objectContaining({counsellorId:owner,start}),undefined,expect.any(Function));
        expect(mocks.create).toHaveBeenCalledWith(expect.anything(),expect.objectContaining({reference:expect.stringMatching(/^BK\d{4}[A-F0-9]{16}$/),counsellorName:'Active counsellor',source:'admin_manual',timezone:'Asia/Kolkata',status:'confirmed'}),{session});
        expect(mocks.enqueue).toHaveBeenCalledWith(id,session);
    });
    it('checks a new requested assignee, without blocking unrelated historical records or requiring a reservation',async()=>{
        const next='6a647bb04a9a6303e5d22080';
        mocks.assignable.mockResolvedValue(null);
        await expect(createResourceDoc(ADMIN_RESOURCES.counselling,{...values,status:'requested',counsellor:next,meetingLink:undefined},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(updateResourceDoc(ADMIN_RESOURCES.counselling,id,{counsellor:next},actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.create).not.toHaveBeenCalled();expect(mocks.update).not.toHaveBeenCalled();expect(mocks.fence).not.toHaveBeenCalled();
        mocks.assignable.mockClear();
        await updateResourceDoc(ADMIN_RESOURCES.counselling,id,{internalNotes:'Historical note',counsellor:owner},actor);
        expect(mocks.assignable).not.toHaveBeenCalled();expect(mocks.update).toHaveBeenCalledTimes(1);
    });
    it('refuses a false video confirmation before any booking write',async()=>{
        await expect(updateResourceDoc(ADMIN_RESOURCES.counselling,id,{status:'confirmed',meetingLink:'https://meet.example.org/demo'},actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.fence).not.toHaveBeenCalled();expect(mocks.update).not.toHaveBeenCalled();
    });
    it('fences confirmation and matches exact prior slot snapshot including status',async()=>{
        await updateResourceDoc(ADMIN_RESOURCES.counselling,id,{status:'confirmed',meetingLink:values.meetingLink},actor);
        expect(mocks.fence).toHaveBeenCalledWith(expect.objectContaining({counsellorId:owner,start}),id,expect.any(Function));
        expect(mocks.update).toHaveBeenCalledWith(expect.anything(),id,expect.objectContaining({status:'confirmed',meetingLink:values.meetingLink,counsellorName:'Active counsellor'}),expect.objectContaining({session,guard:expect.objectContaining({status:'requested',scheduledAt:start,counsellor:owner,durationMinutes:30})}));
        expect(mocks.cancel).toHaveBeenCalledWith(id,session,undefined);
        expect(mocks.enqueue).toHaveBeenCalledWith(id,session);
    });
    it('allows historical unrelated editing and unconfirmation, and clears stale meeting link',async()=>{
        const legacy={...previous,status:'confirmed',scheduledAt:new Date('2025-01-01'),meetingLink:'https://meet.example.org/demo'};
        mocks.read.mockResolvedValue(legacy);
        await updateResourceDoc(ADMIN_RESOURCES.counselling,id,{internalNotes:'Updated'},actor);
        expect(mocks.fence).not.toHaveBeenCalled();
        await updateResourceDoc(ADMIN_RESOURCES.counselling,id,{status:'requested'},actor);
        expect(mocks.update).toHaveBeenLastCalledWith(expect.anything(),id,expect.objectContaining({status:'requested',meetingLink:undefined}),expect.objectContaining({guard:expect.objectContaining({status:'confirmed'})}));
        expect(mocks.cancel).toHaveBeenCalledWith(id,undefined,undefined);
        expect(mocks.fence).not.toHaveBeenCalled();
    });
    it('blocks unsafe bulk booking transitions and permanently preserves booking history',async()=>{
        for(const status of ['confirmed','rescheduled','cancelled']){
            await expect(bulkUpdateStatus(ADMIN_RESOURCES.counselling,[id],status,actor)).rejects.toMatchObject({code:'CONFLICT'});
        }
        expect(mocks.bulk).not.toHaveBeenCalled();
        await expect(deleteResourceDoc(ADMIN_RESOURCES.counselling,id,actor)).rejects.toMatchObject({code:'CONFLICT'});
        expect(mocks.remove).not.toHaveBeenCalled();
        expect(mocks.cancel).not.toHaveBeenCalled();
    });
    it('returns only the confirmed transaction receipt for the post-commit targeted dispatch',async()=>{
        const ticket={bookingId:id,revision:'a'.repeat(32),status:'confirmed',scheduledAt:start.toISOString(),digest:'b'.repeat(64)};
        mocks.enqueue.mockResolvedValueOnce({queued:2,confirmation:ticket});
        const result=await updateResourceDoc(ADMIN_RESOURCES.counselling,id,{status:'confirmed',meetingLink:values.meetingLink},actor);
        expect(result.appointmentDispatch).toEqual(ticket);
        expect(mocks.enqueue).toHaveBeenCalledWith(id,session);
        mocks.enqueue.mockResolvedValueOnce({queued:0});
        const manual=await createResourceDoc(ADMIN_RESOURCES.counselling,values,actor);
        expect(manual.appointmentDispatch).toBeUndefined();
    });
    it('propagates an outbox insertion failure instead of reporting confirmation success',async()=>{
        mocks.enqueue.mockRejectedValueOnce(new Error('outbox unavailable'));
        await expect(updateResourceDoc(ADMIN_RESOURCES.counselling,id,{status:'confirmed',meetingLink:values.meetingLink},actor)).rejects.toThrow('outbox unavailable');
        expect(mocks.update).toHaveBeenCalledWith(expect.anything(),id,expect.objectContaining({reservationRevision:expect.stringMatching(/^[a-f0-9]{32}$/)}),expect.objectContaining({session}));
    });
    it('invalidates queued notice revision on a contact-only edit without sending a new confirmation',async()=>{
        const previousRevision='a'.repeat(32);
        mocks.read.mockResolvedValue({...previous,status:'confirmed',reservationRevision:previousRevision});
        await updateResourceDoc(ADMIN_RESOURCES.counselling,id,{email:'changed@example.com'},actor);
        expect(mocks.update).toHaveBeenCalledWith(expect.anything(),id,expect.objectContaining({reservationRevision:undefined}),expect.objectContaining({guard:expect.objectContaining({reservationRevision:previousRevision})}));
        expect(mocks.cancel).toHaveBeenCalledWith(id,undefined,previousRevision);
        expect(mocks.enqueue).not.toHaveBeenCalled();
    });
    it('preserves submitted contact fields but permits legitimate confirmed cancellations', async () => {
        const revision='a'.repeat(32);
        mocks.read.mockResolvedValue({...previous,source:'website',status:'confirmed',reservationRevision:revision,email:'student@example.com'});
        for (const patch of [{email:'other@example.com'},{studentName:'Different'},{phone:''},{courseInterest:'Changed'}]) {
            await expect(updateResourceDoc(ADMIN_RESOURCES.counselling,id,patch,actor)).rejects.toMatchObject({code:'CONFLICT'});
        }
        expect(mocks.update).not.toHaveBeenCalled();
        await updateResourceDoc(ADMIN_RESOURCES.counselling,id,{email:'student@example.com',studentName:'Student',status:'cancelled',cancellationReason:'Staff cancellation'},actor);
        expect(mocks.update).toHaveBeenCalledWith(expect.anything(),id,expect.objectContaining({status:'cancelled',meetingLink:undefined,reservationRevision:undefined}),expect.objectContaining({guard:expect.objectContaining({status:'confirmed',reservationRevision:revision})}));
        expect(mocks.update.mock.calls[0][2]).not.toHaveProperty('email');
        expect(mocks.update.mock.calls[0][2]).not.toHaveProperty('studentName');
        expect(mocks.cancel).toHaveBeenCalledWith(id,undefined,revision);
        expect(mocks.enqueue).not.toHaveBeenCalled();
    });
    it('rejects fabricated completion, and records only an elapsed reserved appointment outcome', async () => {
        for (const status of ['completed','no_show']) {
            await expect(createResourceDoc(ADMIN_RESOURCES.counselling,{...values,status},actor)).rejects.toMatchObject({code:'CONFLICT'});
            await expect(updateResourceDoc(ADMIN_RESOURCES.counselling,id,{status},actor)).rejects.toMatchObject({code:'CONFLICT'});
            mocks.read.mockResolvedValue({...previous,status:'confirmed'});
            await expect(updateResourceDoc(ADMIN_RESOURCES.counselling,id,{status},actor)).rejects.toMatchObject({code:'CONFLICT'});
        }
        expect(mocks.update).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
        const past=new Date('2020-01-01T05:00:00Z'), revision='b'.repeat(32);
        mocks.read.mockResolvedValue({...previous,status:'confirmed',scheduledAt:past,reservationRevision:revision});
        await expect(updateResourceDoc(ADMIN_RESOURCES.counselling,id,{status:'completed',scheduledAt:new Date('2019-01-01')},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await updateResourceDoc(ADMIN_RESOURCES.counselling,id,{status:'completed'},actor);
        expect(mocks.update).toHaveBeenCalledWith(expect.anything(),id,expect.objectContaining({status:'completed',reservationRevision:undefined}),expect.objectContaining({guard:expect.objectContaining({status:'confirmed',scheduledAt:past,reservationRevision:revision})}));
        expect(mocks.cancel).toHaveBeenCalledWith(id,undefined,revision);
        mocks.read.mockResolvedValue({...previous,status:'completed',scheduledAt:past});
        await expect(updateResourceDoc(ADMIN_RESOURCES.counselling,id,{status:'requested'},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(updateResourceDoc(ADMIN_RESOURCES.counselling,id,{scheduledAt:start},actor)).rejects.toMatchObject({code:'CONFLICT'});
        await expect(updateResourceDoc(ADMIN_RESOURCES.counselling,id,{internalNotes:'Historical note'},actor)).resolves.toMatchObject({id});
    });
    it('update schema allows omitted student fields while creation requires them', () => {
        const rest = { ...values, studentName: undefined, phone: undefined };
        expect(buildResourceSchema(ADMIN_RESOURCES.counselling,'update').safeParse(rest).success).toBe(true);
        expect(buildResourceSchema(ADMIN_RESOURCES.counselling).safeParse(rest).success).toBe(false);
    });
    it('converts admin IST local inputs at schema boundary rather than server timezone',()=>{
        const parsed=buildResourceSchema(ADMIN_RESOURCES.counselling).parse({...values,scheduledAt:'2090-01-01T10:30'});
        expect(parsed.scheduledAt).toEqual(start);
        expect(buildResourceSchema(ADMIN_RESOURCES.counselling).safeParse({...values,scheduledAt:'2090-02-30T10:30'}).success).toBe(false);
    });
});
