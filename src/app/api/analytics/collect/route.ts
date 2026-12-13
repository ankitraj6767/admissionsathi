import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { incrementViewCount, recordAnalyticsEvent, recordAnalyticsEvents, recordAutocompleteQueries } from '@/services/analytics-collector.service';
import { ANALYTICS_EVENTS, contentViewEntity, isNavigationPair, MAX_ANALYTICS_BATCH_EVENTS } from '@/lib/analytics/events';
import { hasSessionCookie } from '@/lib/auth/session-cookie';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const payloadSchema = z.object({
    name: z.string().min(1).max(80),
    path: z.string().max(400).optional(),
    entityType: z.string().max(40).optional(),
    entityId: z.string().max(40).optional(),
    entitySlug: z.string().max(160).optional(),
    referrer: z.string().max(400).optional(),
    anonymousId: z.string().max(80).optional(),
    sessionId: z.string().max(80).optional(),
    device: z.enum(['mobile', 'tablet', 'desktop']).optional(),
    properties: z.record(z.string(), z.unknown()).optional(),
});

const navigationSchema = z.object({ navigation: z.tuple([z.unknown(), z.unknown()]) });
const batchSchema = z.object({ events: z.array(z.unknown()).min(1).max(MAX_ANALYTICS_BATCH_EVENTS) });

function parseEvents(json: unknown): z.infer<typeof payloadSchema>[] {
    // Dispatch by envelope so a normal batch never constructs a Zod error
    // for a missing single-event name. Preserve legacy single-event priority.
    if (!json || typeof json !== 'object') return [];
    if ('name' in json) {
        const single = payloadSchema.safeParse(json);
        if (single.success) return [single.data];
    }

    const batch = 'events' in json && batchSchema.safeParse(json);
    if (batch && batch.success) {
        return batch.data.events.flatMap((event) => {
            const parsed = payloadSchema.safeParse(event);
            return parsed.success ? [parsed.data] : [];
        });
    }

    // Older tabs can still be running the previous navigation-pair collector.
    const navigation = navigationSchema.safeParse(json);
    if (!navigation.success) return [];
    const [left, right] = navigation.data.navigation;
    const first = payloadSchema.safeParse(left);
    const second = payloadSchema.safeParse(right);
    if (!first.success || !second.success || !isNavigationPair(first.data, second.data)) return [];
    return [first.data, second.data];
}

async function recordContentView(event: z.infer<typeof payloadSchema>) {
    const viewEntity = contentViewEntity(event.name);
    if (viewEntity && event.entityType === viewEntity && event.entityId) {
        await incrementViewCount(viewEntity, event.entityId);
    }
}

/** First-party analytics collector. Fire-and-forget: always answers 204. */
export async function POST(request: NextRequest) {
    try {
        const events = parseEvents(await request.json());
        if (!events.length) return new NextResponse(null, { status: 204 });

        const actor = hasSessionCookie(request.headers.get('cookie'))
            ? await import('@/lib/auth/session')
                .then(({ getCurrentActor }) => getCurrentActor())
                .catch(() => null)
            : null;
        const records = events.map((event) => ({ ...event, userId: actor?.id }));
        const first = records[0];
        if (records.length === 1 && first) {
            await recordAnalyticsEvent(first).catch(() => undefined);
        } else {
            await recordAnalyticsEvents(records).catch(() => undefined);
        }
        // Content counters still run even if the event write fails.
        const writes = events.map(recordContentView);
        if (events.some(({ name }) => name === ANALYTICS_EVENTS.search || name === ANALYTICS_EVENTS.searchZeroResults)) {
            writes.push(recordAutocompleteQueries(events));
        }
        await Promise.allSettled(writes);
    } catch {
        /* never surface analytics failures to the client */
    }
    return new NextResponse(null, { status: 204 });
}
