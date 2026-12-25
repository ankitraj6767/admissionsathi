import { afterEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { bookedSlotsInRange } from '@/db/repositories/counsellor.repository';
import { getAvailableSlots } from '@/services/counselling-public.service';

vi.mock('@/db/repositories/counsellor.repository', () => ({ bookedSlotsInRange: vi.fn() }));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load }));

afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
});

describe('public counselling availability', () => {
    it('queries one seven-day window and excludes a booked slot', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-11T08:30:00Z'));
        const bookedAt = new Date('2026-12-12T04:30:00Z');
        vi.mocked(bookedSlotsInRange).mockResolvedValue([{ scheduledAt: bookedAt, durationMinutes: 30 }]);
        const counsellor = {
            _id: new Types.ObjectId(),
            availability: [
                { weekday: 6, startTime: '10:00', endTime: '10:30', isActive: true },
                { weekday: 6, startTime: '22:00', endTime: '22:30', isActive: true },
                { weekday: 6, startTime: '18:00', endTime: '18:30', isActive: false },
            ],
        };

        const slots = await getAvailableSlots(counsellor);
        expect(bookedSlotsInRange).toHaveBeenCalledExactlyOnceWith(
            String(counsellor._id), new Date('2026-12-11T18:30:00Z'), new Date('2026-12-18T18:30:00Z'),
        );
        const remaining = new Date('2026-12-12T16:30:00Z');
        expect(slots).toEqual([{
            iso: remaining.toISOString(),
            label: remaining.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }),
            dayLabel: remaining.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' }),
        }]);
    });

    it('reuses the pooled schedule until the date changes without querying bookings', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-11T08:30:00Z'));
        const first = await getAvailableSlots(null);
        expect(first).toHaveLength(30);
        expect(await getAvailableSlots(null)).toBe(first);
        vi.setSystemTime(new Date('2026-12-12T08:30:00Z'));
        const next = await getAvailableSlots(null);
        expect(next).toHaveLength(30);
        expect(next[0]?.iso).not.toEqual(first[0]?.iso);
        expect(bookedSlotsInRange).not.toHaveBeenCalled();
    });
});

it('rolls the pooled timetable at India midnight regardless of the host time zone', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T18:29:59Z'));
    expect((await getAvailableSlots(null))[0].iso).toBe('2026-12-15T04:30:00.000Z');
    vi.setSystemTime(new Date('2026-12-14T18:30:00Z'));
    expect((await getAvailableSlots(null))[0].iso).toBe('2026-12-16T04:30:00.000Z');
});

it('does not invent named availability when the calendar has no active hours or bookings are closed', async () => {
    const _id = new Types.ObjectId();
    expect(await getAvailableSlots({ _id, availability: [] })).toEqual([]);
    expect(await getAvailableSlots({ _id, availability: [{ weekday: 6, startTime: '10:00', endTime: '10:30', isActive: false }] })).toEqual([]);
    expect(await getAvailableSlots({ _id, isAcceptingLeads: false, availability: [{ weekday: 6, startTime: '10:00', endTime: '10:30', isActive: true }] })).toEqual([]);
    expect(bookedSlotsInRange).not.toHaveBeenCalled();
});

it('excludes partial overlaps, windows too short, busy days, but keeps exact touching boundaries', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-11T08:30:00Z'));
    // Saturday: recorded reservation from 10:15 to 10:45 IST.
    vi.mocked(bookedSlotsInRange).mockResolvedValue([{ scheduledAt: new Date('2026-12-12T04:45:00Z'), durationMinutes: 30 }]);
    const counsellor = {
        _id: new Types.ObjectId(), status: 'active' as const, isAcceptingLeads: true, freeSessionMinutes: 30,
        availability: [
            { weekday: 6, startTime: '09:45', endTime: '10:15', isActive: true },
            { weekday: 6, startTime: '10:00', endTime: '11:00', isActive: true },
            { weekday: 6, startTime: '10:45', endTime: '11:30', isActive: true },
            { weekday: 6, startTime: '12:00', endTime: '12:15', isActive: true },
        ],
    };
    expect((await getAvailableSlots(counsellor)).map(slot => slot.iso)).toEqual([
        '2026-12-12T04:15:00.000Z', '2026-12-12T05:15:00.000Z',
    ]);
    expect(await getAvailableSlots({ ...counsellor, maxDailyBookings: 1 })).toEqual([]);
});

it('fails closed with stale/deleted profiles, invalid duration or reservation read failure', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-11T08:30:00Z'));
    const profile = { _id: new Types.ObjectId(), availability: [{ weekday: 6, startTime: '10:00', endTime: '11:00', isActive: true }] };
    expect(await getAvailableSlots({ ...profile, isDeleted: true })).toEqual([]);
    expect(await getAvailableSlots({ ...profile, status: 'archived' })).toEqual([]);
    expect(await getAvailableSlots({ ...profile, freeSessionMinutes: 1000 })).toEqual([]);
    expect(bookedSlotsInRange).not.toHaveBeenCalled();
    vi.mocked(bookedSlotsInRange).mockRejectedValueOnce(new Error('private DB error'));
    expect(await getAvailableSlots(profile)).toEqual([]);
    vi.mocked(bookedSlotsInRange).mockResolvedValueOnce([{ scheduledAt: new Date('2026-12-12T04:30:00Z'), durationMinutes: NaN }]);
    expect(await getAvailableSlots(profile)).toEqual([]);
});
