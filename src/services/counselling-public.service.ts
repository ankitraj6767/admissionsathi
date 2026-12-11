import 'server-only';
import { cache } from 'react';
import type { CounsellorDoc } from '@/db/models/counselling.model';
import { toPlain } from '@/db/repositories/base.repository';
import { bookedSlotsInRange, getCounsellorBySlug, listCounsellors } from '@/db/repositories/counsellor.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

export const getCounsellorDirectory = cached(
    async () => toPlain(await listCounsellors({ limit: 24, acceptingOnly: false })),
    ['counsellor-directory'],
    { tags: [CACHE_TAGS.counsellors], revalidate: CACHE_TTL.long },
);

const loadCounsellor = cached(async (slug: string) => {
    const counsellor = await getCounsellorBySlug(slug);
    return counsellor ? toPlain(counsellor) : null;
}, ['counsellor-detail'], {
    tags: [CACHE_TAGS.counsellors], revalidate: CACHE_TTL.medium,
});

export const getCounsellor = cache(loadCounsellor);

export interface SlotOption {
    iso: string;
    label: string;
    dayLabel: string;
}

type Availability = Pick<NonNullable<CounsellorDoc['availability']>[number], 'weekday' | 'startTime' | 'isActive'>;

const pooledAvailability = [1, 2, 3, 4, 5, 6].flatMap((weekday) =>
    ['10:00', '11:30', '15:00', '16:30', '18:00'].map((startTime) => ({ weekday, startTime, isActive: true })),
);

let slotTime: Intl.DateTimeFormat | undefined;
let slotDay: Intl.DateTimeFormat | undefined;

function formatSlots(start: Date, days: number, availability: Availability[], taken: ReadonlySet<number>): SlotOption[] {
    slotTime ??= new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
    slotDay ??= new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
    const slots: SlotOption[] = [];
    const day = new Date(start);

    for (let offset = 0; offset < days; offset += 1, day.setDate(day.getDate() + 1)) {
        const weekday = day.getDay();
        for (const slot of availability) {
            if (!slot.isActive || slot.weekday !== weekday) continue;
            const [hour, minute] = slot.startTime.split(':').map(Number);
            const time = new Date(day);
            time.setHours(hour ?? 10, minute ?? 0, 0, 0);
            if (!Number.isFinite(time.getTime()) || taken.has(time.getTime())) continue;
            slots.push({ iso: time.toISOString(), label: slotTime.format(time), dayLabel: slotDay.format(time) });
            if (slots.length === 60) return slots;
        }
    }
    return slots;
}

// The pooled timetable is derived entirely from code and tomorrow's date. Keep
// one computed result per warm instance and rebuild it at the day boundary.
const noBookings = new Set<number>();
let pooledSlots: { start: number; days: number; slots: SlotOption[] } | undefined;

export async function getAvailableSlots(
    counsellor: Pick<CounsellorDoc, '_id' | 'availability'> | null,
    days = 7,
): Promise<SlotOption[]> {
    if (days < 1) return [];
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() + 1);

    if (!counsellor) {
        if (pooledSlots?.start !== start.getTime() || pooledSlots.days !== days) {
            pooledSlots = { start: start.getTime(), days, slots: formatSlots(start, days, pooledAvailability, noBookings) };
        }
        return pooledSlots.slots;
    }

    const end = new Date(start);
    end.setDate(end.getDate() + days);
    const taken = await bookedSlotsInRange(String(counsellor._id), start, end);
    const availability = counsellor.availability?.length ? counsellor.availability : pooledAvailability;
    return formatSlots(start, days, availability, new Set(taken.map((date) => date.getTime())));
}
