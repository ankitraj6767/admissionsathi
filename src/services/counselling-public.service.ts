import 'server-only';
import { bookingDuration, reservationIntervals, validRequestWindow } from '@/lib/counselling/student-booking-time';
import { pooledSlots } from '@/lib/pooled-slots';
import { cache } from 'react';
import type { CounsellorDoc } from '@/db/models/counselling.model';
import { toPlain } from '@/db/repositories/base.repository';
import { bookedSlotsInRange, getPublicCounsellorBySlug, listPublicCounsellorProfiles } from '@/db/repositories/counsellor.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

export const getCounsellorDirectory = cached(
    async () => toPlain(await listPublicCounsellorProfiles()),
    ['counsellor-directory-public-projection-v3-demo-guard'],
    { tags: [CACHE_TAGS.counsellors], revalidate: CACHE_TTL.long },
);

const loadCounsellor = cached(async (slug: string) => {
    const counsellor = await getPublicCounsellorBySlug(slug);
    return counsellor ? toPlain(counsellor) : null;
}, ['counsellor-detail-public-projection-v3-demo-guard'], {
    tags: [CACHE_TAGS.counsellors], revalidate: CACHE_TTL.medium,
});

export const getCounsellor = cache(loadCounsellor);

/** The public preference query can contain arbitrary input. Resolve its
 * validated slug live rather than creating a durable cache key for it. */
export async function getPreferredCounsellor(slug:string) {
    if(!/^[a-z0-9][a-z0-9-]{0,139}$/.test(slug))return null;
    const profile=await getPublicCounsellorBySlug(slug);
    return profile?toPlain(profile):null;
}

export interface SlotOption {
    iso: string;
    label: string;
    dayLabel: string;
}

type Availability = Pick<NonNullable<CounsellorDoc['availability']>[number], 'weekday' | 'startTime' | 'endTime' | 'isActive'>;

let slotTime: Intl.DateTimeFormat | undefined;
let slotDay: Intl.DateTimeFormat | undefined;

const indiaOffset = 330 * 60_000;
const dayMs = 86_400_000;

function formatSlots(firstDay: number, days: number, availability: Availability[], duration: number, taken: readonly { start: number; end: number }[], maxDaily: number | undefined): SlotOption[] {
    slotTime ??= new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
    slotDay ??= new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
    const slots: SlotOption[] = [];
    const seen = new Set<number>();
    for (let offset = 0; offset < days; offset += 1) {
        const wallDay = (firstDay + offset) * dayMs;
        const weekday = new Date(wallDay).getUTCDay();
        const dayStart = wallDay - indiaOffset;
        if (maxDaily !== undefined && taken.filter(row => row.start >= dayStart && row.start < dayStart + dayMs).length >= maxDaily) continue;
        for (const slot of availability) {
            if (slot.weekday !== weekday || !validRequestWindow(slot, duration)) continue;
            const [hour, minute] = slot.startTime.split(':').map(Number);
            const timestamp = wallDay - indiaOffset + (hour * 60 + minute) * 60_000;
            if (seen.has(timestamp) || taken.some(row => row.start < timestamp + duration * 60_000 && row.end > timestamp)) continue;
            seen.add(timestamp);
            const time = new Date(timestamp);
            slots.push({ iso: time.toISOString(), label: slotTime.format(time), dayLabel: slotDay.format(time) });
        }
    }
    return slots.sort((a, b) => a.iso.localeCompare(b.iso)).slice(0, 60);
}

export async function getAvailableSlots(
    counsellor: (Pick<CounsellorDoc, '_id' | 'availability'> & Partial<Pick<CounsellorDoc, 'isAcceptingLeads' | 'isDeleted' | 'status' | 'freeSessionMinutes' | 'maxDailyBookings'>>) | null,
    days = 7,
): Promise<SlotOption[]> {
    if (!Number.isFinite(days) || days < 1) return [];
    days = Math.min(30, Math.floor(days));
    if (!counsellor) return pooledSlots(days);
    // An empty/inactive named calendar is unknown availability, never a generic fallback.
    if (counsellor.isDeleted === true || (counsellor.status && counsellor.status !== 'active') || counsellor.isAcceptingLeads === false
        || !counsellor.availability?.some((slot) => slot.isActive === true)) return [];
    const duration = bookingDuration(counsellor.freeSessionMinutes);
    if (duration === null) return [];
    const firstDay = Math.floor((Date.now() + indiaOffset) / dayMs) + 1;
    const start = new Date(firstDay * dayMs - indiaOffset);
    const end = new Date(start.getTime() + days * dayMs);
    try {
        const taken = reservationIntervals(await bookedSlotsInRange(String(counsellor._id), start, end));
        if (!taken) return []; // An incomplete reserved interval cannot prove a free selection.
        const maxDaily = typeof counsellor.maxDailyBookings === 'number' && Number.isInteger(counsellor.maxDailyBookings)
            && counsellor.maxDailyBookings > 0 ? counsellor.maxDailyBookings : undefined;
        return formatSlots(firstDay, days, counsellor.availability, duration, taken, maxDaily);
    } catch {
        // Never advertise a named calendar when the reservation read failed.
        return [];
    }
}
