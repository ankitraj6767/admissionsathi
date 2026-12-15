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
        vi.setSystemTime(new Date(2026, 11, 11, 14));
        const bookedAt = new Date(2026, 11, 12, 10);
        vi.mocked(bookedSlotsInRange).mockResolvedValue([bookedAt]);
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
            String(counsellor._id), new Date(2026, 11, 12), new Date(2026, 11, 19),
        );
        const remaining = new Date(2026, 11, 12, 22);
        expect(slots).toEqual([{
            iso: remaining.toISOString(),
            label: remaining.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }),
            dayLabel: remaining.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' }),
        }]);
    });

    it('reuses the pooled schedule until the date changes without querying bookings', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(2026, 11, 11, 14));
        const first = await getAvailableSlots(null);
        expect(first).toHaveLength(30);
        expect(await getAvailableSlots(null)).toBe(first);
        vi.setSystemTime(new Date(2026, 11, 12, 14));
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
