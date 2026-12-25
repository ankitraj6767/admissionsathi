import mongoose, { type Connection, type Model } from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Counsellor, CounsellingBooking, type CounsellorDoc, type CounsellingBookingDoc } from '@/db/models/counselling.model';
import { reserveConfirmedBookingOnConnection } from '@/db/repositories/booking-reservation.repository';
import { istDayWindow } from '@/lib/admin/booking-time';

// Isolated replica-set test, opt-in because the normal integration harness
// starts a standalone MongoMemoryServer and cannot exercise transactions.
// RUN_BOOKING_REPLSET=1 npm run test:integration -- tests/integration/repositories/booking-reservation-replica-set.test.ts
describe.runIf(process.env.RUN_BOOKING_REPLSET === '1')('concurrent actual booking reservations on a disposable replica set', () => {
    let repl: MongoMemoryReplSet;
    let connection: Connection;
    let counsellors: Model<CounsellorDoc>;
    let bookings: Model<CounsellingBookingDoc>;
    beforeAll(async () => {
        repl = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
        connection = await mongoose.createConnection(repl.getUri(), { dbName: 'booking-reservation-test' }).asPromise();
        counsellors = connection.model('Counsellor', Counsellor.schema);
        bookings = connection.model('CounsellingBooking', CounsellingBooking.schema);
        await Promise.all([counsellors.init(), bookings.init()]);
    }, 120_000);
    afterAll(async () => { await connection?.close(); await repl?.stop(); }, 60_000);
    it('allows one of two simultaneous overlapping confirms, then allows the adjacent interval', async () => {
        const days = new Date(Date.now() + 3 * 86_400_000);
        const day = istDayWindow(days);
        const start = new Date(day.start.getTime() + 10 * 3600_000);
        const counsellor = await counsellors.create({
            name:'Test counsellor', slug:'test-reservation-counsellor', email:'counsellor@example.invalid',
            status:'active', sessionModes:['Phone Call'], maxDailyBookings:8,
            availability:[{weekday:day.weekday,startTime:'10:00',endTime:'12:00',isActive:true}],
        });
        const reserve = (reference:string, time:Date) => reserveConfirmedBookingOnConnection(connection,{
            counsellorId:String(counsellor._id),start:time,end:new Date(time.getTime()+30*60_000),durationMinutes:30,mode:'Phone Call',
        },undefined,async(session)=>{
            const [record]=await bookings.create([{
                reference,counsellor:counsellor._id,studentName:'Test Student',phone:'9876500000',mode:'Phone Call',
                type:'general',status:'confirmed',scheduledAt:time,durationMinutes:30,
            }],{session});
            return String(record._id);
        });
        const results=await Promise.allSettled([reserve('BKRACE1',start),reserve('BKRACE2',start)]);
        expect(results.filter((result)=>result.status==='fulfilled')).toHaveLength(1);
        const rejected=results.find((result)=>result.status==='rejected');
        expect(rejected).toMatchObject({status:'rejected',reason:{code:'CONFLICT'}});
        expect(await bookings.countDocuments({counsellor:counsellor._id,status:'confirmed'})).toBe(1);
        await expect(reserve('BKADJACENT',new Date(start.getTime()+30*60_000))).resolves.toBeTypeOf('string');
        expect(await bookings.countDocuments({counsellor:counsellor._id,status:'confirmed'})).toBe(2);
    });
});
