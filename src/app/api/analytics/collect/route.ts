import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { incrementViewCount, recordAnalyticsEvent, recordNavigationEvents } from '@/services/analytics.service';
import { contentViewEntity, isNavigationPair } from '@/lib/analytics/events';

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

/** Accept legacy singles and at most one same-page navigation pair. */
function parseEvents(json: unknown): z.infer<typeof payloadSchema>[] {
    const single = payloadSchema.safeParse(json);
    if (single.success) return [single.data];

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

        // Auth.js reads the session from cookies. With no Cookie header there
        // is no session to resolve; any cookie-bearing request still goes
        // through the existing resolver (including secure and chunked cookies).
        const actor = request.headers.has('cookie')
            ? await import('@/lib/auth/session')
                .then(({ getCurrentActor }) => getCurrentActor())
                .catch(() => null)
            : null;
        const records = events.map((event) => ({ ...event, userId: actor?.id }));
        const first = records[0];
        if (records.length === 1 && first) {
            await recordAnalyticsEvent(first).catch(() => undefined);
        } else {
            await recordNavigationEvents(records).catch(() => undefined);
        }
        // The content counter stays independent even if the event storage is unavailable.
        for (const event of events) {
            await recordContentView(event).catch(() => undefined);
        }
    } catch {
        /* never surface analytics failures to the client */
    }
    return new NextResponse(null, { status: 204 });
}
