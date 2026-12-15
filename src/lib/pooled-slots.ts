import type { SlotOption } from '@/services/counselling-public.service';

export const pooledAvailability = [1, 2, 3, 4, 5, 6].flatMap((weekday) =>
    ['10:00', '11:30', '15:00', '16:30', '18:00'].map((startTime) => ({ weekday, startTime, isActive: true })),
);

// The shared schedule is India-local wall time. Keep it independent of both
// the build date and the visitor's time zone. India has a fixed UTC offset.
const offset = 330 * 60_000;
const dayMs = 86_400_000;
let cached: { today: number; days: number; slots: SlotOption[] } | undefined;

export function pooledSlots(days = 7, now = Date.now()): SlotOption[] {
    const today = Math.floor((now + offset) / dayMs);
    if (cached?.today === today && cached.days === days) return cached.slots;
    const time = new Intl.DateTimeFormat('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' });
    const date = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'Asia/Kolkata' });
    const slots: SlotOption[] = [];
    for (let i = 1; i <= days && slots.length < 60; i++) {
        const day = (today + i) * dayMs;
        const weekday = new Date(day).getUTCDay();
        for (const slot of pooledAvailability) {
            if (slot.weekday !== weekday) continue;
            const [hour, minute] = slot.startTime.split(':').map(Number);
            const at = new Date(day - offset + (hour * 60 + minute) * 60_000);
            slots.push({ iso: at.toISOString(), label: time.format(at), dayLabel: date.format(at) });
        }
    }
    cached = { today, days, slots };
    return slots;
}
