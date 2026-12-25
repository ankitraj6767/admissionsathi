import type { NextRequest } from 'next/server';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { normalizeComparisonSlugs } from '@/lib/college-comparison';
import { rateLimit } from '@/lib/rate-limit';
import { getMiniColleges } from '@/services/mini-college.service';

export const runtime = 'nodejs';

export const dynamic = 'force-dynamic';

const noStore = {
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
};

/** Hydrate only explicit browser selections; homepage starter fallback stays server-only. */
export async function GET(request: NextRequest) {
    const params = request.nextUrl.searchParams;
    // A browser shortlist may be personal. Accept only the intended bounded
    // selection; never let arbitrary extra values become shared cache keys.
    const raw = params.getAll('slugs');
    if ([...params.keys()].some(key => key !== 'slugs')
        || raw.length > 40 || raw.some(value => value.length > 4096)) {
        return Response.json({ error: 'Invalid college selection.' }, { status: 400, headers: noStore });
    }
    const slugs = normalizeComparisonSlugs(raw);
    if (slugs.length === 0) {
        // An empty tray must remain empty. Invalid input never falls through to
        // the service's featured-college fallback.
        if (raw.some(value => value.trim())) {
            return Response.json({ error: 'No valid college slugs supplied.' }, { status: 400, headers: noStore });
        }
        return Response.json({ colleges: [] }, { headers: noStore });
    }

    const limited = await rateLimit({ key: 'colleges:mini', limit: 60, windowSeconds: 60 });
    if (!limited.success) {
        return Response.json({ error: 'Too many college requests. Try again shortly.' }, {
            status: 429, headers: { ...noStore, 'Retry-After': String(limited.retryAfterSeconds) },
        });
    }

    try {
        const colleges = await withHealthyReads(() => getMiniColleges(slugs));
        // Check current published visibility on each explicit request. Unlike
        // homepage editor starters, no durable/shared cache is appropriate.
        return Response.json({ colleges }, { headers: noStore });
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        // A temporary read failure is not a healthy empty catalogue result.
        return Response.json({ colleges: [], unavailable: true, error: 'College details are temporarily unavailable.' }, { status: 503, headers: noStore });
    }
}
