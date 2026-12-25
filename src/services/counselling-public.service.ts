import 'server-only';
import { pooledSlots } from '@/lib/pooled-slots';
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

let slotTime: Intl.DateTimeFormat | undefined;
let slotDay: Intl.DateTimeFormat | undefined;

const indiaOffset = 330 * 60_000;
const dayMs = 86_400_000;

function formatSlots(firstDay: number, days: number, availability: Availability[], taken: ReadonlySet<number>): SlotOption[] {
    slotTime ??= new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
    slotDay ??= new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
    const slots: SlotOption[] = [];
    const seen = new Set<number>();
    for (let offset = 0; offset < days; offset += 1) {
        const wallDay = (firstDay + offset) * dayMs;
        const weekday = new Date(wallDay).getUTCDay();
        for (const slot of availability) {
            if (!slot.isActive || slot.weekday !== weekday || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.startTime)) continue;
            const [hour, minute] = slot.startTime.split(':').map(Number);
            const timestamp = wallDay - indiaOffset + (hour * 60 + minute) * 60_000;
            if (taken.has(timestamp) || seen.has(timestamp)) continue;
            seen.add(timestamp);
            const time = new Date(timestamp);
            slots.push({ iso: time.toISOString(), label: slotTime.format(time), dayLabel: slotDay.format(time) });
        }
    }
    return slots.sort((a, b) => a.iso.localeCompare(b.iso)).slice(0, 60);
}

export async function getAvailableSlots(
    counsellor: (Pick<CounsellorDoc, '_id' | 'availability'> & Partial<Pick<CounsellorDoc, 'isAcceptingLeads'>>) | null,
    days = 7,
): Promise<SlotOption[]> {
    if (!Number.isFinite(days) || days < 1) return [];
    days = Math.min(30, Math.floor(days));
    if (!counsellor) return pooledSlots(days);
    // An empty/inactive named calendar is unknown availability, never a generic fallback.
    if (counsellor.isAcceptingLeads === false || !counsellor.availability?.some((slot) => slot.isActive)) return [];
    const firstDay = Math.floor((Date.now() + indiaOffset) / dayMs) + 1;
    const start = new Date(firstDay * dayMs - indiaOffset);
    const end = new Date(start.getTime() + days * dayMs);
    const taken = await bookedSlotsInRange(String(counsellor._id), start, end);
    return formatSlots(firstDay, days, counsellor.availability, new Set(taken.map((date) => date.getTime())));
}
