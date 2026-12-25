import { NextResponse, type NextRequest } from 'next/server';
import { normalizePlannerCatalogueSlugs } from '@/lib/planner-catalogue';
import { loadPlannerCatalogue } from '@/services/planner-catalogue.service';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { rateLimit } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };

/** Explicit, bounded, read-only lookup of public catalogue names. No plan data
 * is accepted or stored, and this visitor's selection isn't CDN-cached. */
export async function GET(request: NextRequest) {
    const slugs = normalizePlannerCatalogueSlugs(request.nextUrl.searchParams.getAll('slugs'));
    if (slugs.length === 0) {
        return NextResponse.json({ error: 'Select one or more catalogue colleges.' }, { status: 400, headers });
    }
    const limited = await rateLimit({ key: 'planner:catalogue', limit: 20, windowSeconds: 60 });
    if (!limited.success) {
        return NextResponse.json({ error: 'Too many catalogue requests. Try again shortly.' }, {
            status: 429, headers: { ...headers, 'Retry-After': String(limited.retryAfterSeconds) },
        });
    }
    try {
        return NextResponse.json(await withHealthyReads(() => loadPlannerCatalogue(slugs)), { headers });
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        return NextResponse.json({ error: 'The catalogue is temporarily unavailable. Try again shortly.' }, { status: 503, headers });
    }
}
