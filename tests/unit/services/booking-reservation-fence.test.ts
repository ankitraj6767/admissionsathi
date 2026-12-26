import { Types } from 'mongoose';
import { EXCLUDE_DEMO_COUNSELLORS } from '@/config/demo-counsellors';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { overlappingBookingFilter, reserveConfirmedBookingOnConnection } from '@/db/repositories/booking-reservation.repository';
import { istDayWindow } from '@/lib/admin/booking-time';
import type { Connection } from 'mongoose';

const ownerId='6a647bb04a9a6303e5d22078', bookingId='6a647bb04a9a6303e5d22079';
const start=new Date('2090-01-01T05:00:00Z');
const reservation={counsellorId:ownerId,start,end:new Date(start.getTime()+30*60_000),durationMinutes:30,mode:'Phone Call' as const};
const call=vi.hoisted(()=>({fence:vi.fn(),fenceExec:vi.fn(),find:vi.fn(),findExec:vi.fn(),count:vi.fn(),countExec:vi.fn(),tx:vi.fn(),end:vi.fn(),start:vi.fn()}));
const session={withTransaction:call.tx,endSession:call.end};
const fenceChain={select:()=>fenceChain,lean:()=>fenceChain,exec:call.fenceExec};
const overlapChain={select:()=>overlapChain,session:(value:unknown)=>{expect(value).toBe(session);return overlapChain;},maxTimeMS:()=>overlapChain,lean:()=>overlapChain,exec:call.findExec};
const countChain={session:()=>countChain,maxTimeMS:()=>countChain,exec:call.countExec};
const connection={model:(name:string)=>name==='Counsellor'?{findOneAndUpdate:call.fence}:{findOne:call.find,countDocuments:call.count},startSession:call.start} as unknown as Connection;
beforeEach(()=>{
    call.fence.mockReturnValue(fenceChain); call.find.mockReturnValue(overlapChain); call.count.mockReturnValue(countChain);
    call.fenceExec.mockResolvedValue({name:'Counsellor',sessionModes:['Phone Call'],maxDailyBookings:8,availability:[{weekday:istDayWindow(start).weekday,startTime:'10:00',endTime:'12:00',isActive:true}]});
    call.findExec.mockResolvedValue(null);call.countExec.mockResolvedValue(0);
    call.start.mockResolvedValue(session);call.tx.mockImplementation(async(fn:()=>Promise<unknown>)=>fn());
});
describe('reservation concurrency fence',()=>{
    it('matches half-open intervals, excludes target, includes long legacy duration and reserved states',()=>{
        const filter=overlappingBookingFilter(reservation,bookingId);
        expect(filter).toMatchObject({counsellor:new Types.ObjectId(ownerId),_id:{$ne:new Types.ObjectId(bookingId)},status:{$in:['confirmed','rescheduled']},scheduledAt:{$lt:reservation.end},$or:[{scheduledAt:{$gte:new Date(start.getTime()-240*60000)}},{durationMinutes:{$gt:240}}]});
        expect(JSON.stringify(filter.$expr)).toContain('"$gt"');
    });
    it('writes counsellor fence and overlap/daily queries using same transaction before target write',async()=>{
        const save=vi.fn(async()=>true);
        await expect(reserveConfirmedBookingOnConnection(connection,reservation,bookingId,save)).resolves.toBe(true);
        expect(call.fence).toHaveBeenCalledWith({_id:ownerId,status:'active',isDeleted:{$ne:true},...EXCLUDE_DEMO_COUNSELLORS},{$inc:{bookingAccessRevision:1}},{session,new:true,timestamps:false});
        expect(call.find).toHaveBeenCalledWith(overlappingBookingFilter(reservation,bookingId));
        expect(save).toHaveBeenCalledWith(session,'Counsellor');
        expect(call.end).toHaveBeenCalledOnce();
    });
    it('refuses inactive counsellor, overlap or exhausted daily capacity before any target write',async()=>{
        const save=vi.fn();
        call.fenceExec.mockResolvedValueOnce(null);
        await expect(reserveConfirmedBookingOnConnection(connection,reservation,bookingId,save)).rejects.toMatchObject({code:'CONFLICT'});
        call.findExec.mockResolvedValueOnce({_id:'conflict'});
        await expect(reserveConfirmedBookingOnConnection(connection,reservation,bookingId,save)).rejects.toThrow(/overlapping/);
        call.countExec.mockResolvedValueOnce(8);
        await expect(reserveConfirmedBookingOnConnection(connection,reservation,bookingId,save)).rejects.toThrow(/daily booking limit/);
        expect(save).not.toHaveBeenCalled();
    });
    it('rechecks overlap upon transaction retry and fails closed on standalone databases',async()=>{
        const save=vi.fn(async()=>true);
        call.tx.mockImplementationOnce(async(fn:()=>Promise<unknown>)=>{await fn();call.findExec.mockResolvedValueOnce({_id:'other'});return fn();});
        await expect(reserveConfirmedBookingOnConnection(connection,reservation,bookingId,save)).rejects.toThrow(/overlapping/);
        expect(save).toHaveBeenCalledOnce();
        call.tx.mockRejectedValueOnce({code:20});
        await expect(reserveConfirmedBookingOnConnection(connection,reservation,bookingId,save)).rejects.toThrow(/not confirmed/);
        expect(save).toHaveBeenCalledOnce();
    });
});
