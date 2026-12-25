import { describe, expect, it } from 'vitest';
import { bookingReservationForMutation, prepareBookingPatch, validMeetingUrl, validateCounsellorWindow } from '@/lib/admin/booking-confirmation';
import { formatAdminIstDateTime, parseAdminIstDateTime, istDayWindow } from '@/lib/admin/booking-time';

const owner = '6a647bb04a9a6303e5d22078';
const now = new Date('2026-12-25T00:00:00Z');
const start = parseAdminIstDateTime('2026-12-26T10:30');
const prior = { status: 'requested', counsellor: owner, scheduledAt: start, durationMinutes: 30, mode: 'Video Call' };
const link = 'https://meet.google.com/abc-defg-hij';
describe('booking scheduling IST and validation', () => {
    it('round-trips admin local datetime independently of the server timezone', () => {
        expect(start.toISOString()).toBe('2026-12-26T05:00:00.000Z');
        expect(formatAdminIstDateTime(start)).toBe('2026-12-26T10:30');
        const historic = new Date('2026-12-25T05:00:34.123Z');
        expect(parseAdminIstDateTime(formatAdminIstDateTime(historic))).toEqual(historic);
        expect(parseAdminIstDateTime('2026-12-26T10:30+05:30')).toEqual(start);
        expect(Number.isNaN(parseAdminIstDateTime('2027-02-29T10:30').getTime())).toBe(true);
        expect(Number.isNaN(parseAdminIstDateTime('2027-01-01T25:00').getTime())).toBe(true);
    });
    it('requires explicit real reservation evidence', () => {
        expect(() => bookingReservationForMutation(prior,{ status:'confirmed' },now)).toThrow(/meeting link/);
        const reservation = bookingReservationForMutation(prior,{ status:'confirmed',meetingLink:link },now);
        expect(reservation).toMatchObject({ counsellorId:owner,start,durationMinutes:30,mode:'Video Call',meetingLink:link });
        expect(reservation?.end).toEqual(new Date(start.getTime()+30*60_000));
        expect(() => bookingReservationForMutation(prior,{status:'confirmed', counsellor:undefined,meetingLink:link},now)).toThrow(/counsellor/);
        expect(() => bookingReservationForMutation(prior,{status:'confirmed',durationMinutes:4,meetingLink:link},now)).toThrow(/duration/);
        expect(() => bookingReservationForMutation(prior,{status:'confirmed',scheduledAt:new Date('2026-12-24'),meetingLink:link},now)).toThrow(/future/);
    });
    it.each(['https://meet.example.org/admission-sathi','javascript:alert(1)','http://meet.google.com/abc-defg-hij','https://person:secret@meet.google.com/abc','https://localhost/meeting','https://meet.google.com/','https://meet.google.com/placeholder'])('rejects unsafe or placeholder meeting URL %#',(url)=>{
        expect(validMeetingUrl(url)).toBeUndefined();
    });
    it('permits legitimate meeting passcode query links and phone booking with no link',()=>{
        const zoom='https://zoom.us/j/123456789?pwd=abc';
        expect(validMeetingUrl(zoom)).toBe(zoom);
        const patch={status:'confirmed',mode:'Phone Call',meetingLink:'https://meet.example.org/legacy'};
        const reservation=bookingReservationForMutation(prior,patch,now);
        expect(reservation?.meetingLink).toBeUndefined();
        prepareBookingPatch(prior,patch,reservation);
        expect(patch.meetingLink).toBeUndefined();
    });
    it('allows unrelated edits to legacy historical confirmations and cancelling/unconfirming',()=>{
        const historical={...prior,status:'confirmed',scheduledAt:new Date('2025-01-01'),meetingLink:'https://meet.example.org/demo'};
        expect(bookingReservationForMutation(historical,{internalNotes:'updated',status:'confirmed',scheduledAt:historical.scheduledAt,meetingLink:historical.meetingLink},now)).toBeNull();
        const patch={status:'cancelled'};
        expect(bookingReservationForMutation(historical,patch,now)).toBeNull();
        prepareBookingPatch(historical,patch,null);
        expect(patch).toHaveProperty('meetingLink',undefined);
        expect(bookingReservationForMutation(historical,{status:'requested'},now)).toBeNull();
        expect(()=>bookingReservationForMutation(historical,{scheduledAt:start},now)).toThrow(/meeting link/);
    });
    it('validates active configured IST availability and mode; never invents a slot',()=>{
        const reservation=bookingReservationForMutation(prior,{status:'confirmed',meetingLink:link},now)!;
        const weekday=istDayWindow(start).weekday;
        const good={availability:[{weekday,startTime:'10:00',endTime:'11:30',isActive:true}],sessionModes:['Video Call']};
        expect(()=>validateCounsellorWindow(reservation,good,now)).not.toThrow();
        expect(()=>validateCounsellorWindow(reservation,{...good,availability:[]},now)).toThrow(/availability/);
        expect(()=>validateCounsellorWindow(reservation,{...good,sessionModes:['Phone Call']},now)).toThrow(/mode/);
        expect(()=>validateCounsellorWindow(reservation,{...good,availability:[{weekday,startTime:'10:00',endTime:'10:45',isActive:true}]},now)).toThrow(/availability/);
    });
});
