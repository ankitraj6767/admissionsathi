import type { NextRequest } from 'next/server';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { normalizeComparisonSlugs } from '@/lib/college-comparison';
import { getMiniColleges } from '@/services/mini-college.service';

export const runtime = 'nodejs';

const noStore = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };

/** Hydrate only explicit browser selections; homepage starter fallback stays server-only. */
export async function GET(request: NextRequest) {
    const raw = request.nextUrl.searchParams.getAll('slugs');
    const slugs = normalizeComparisonSlugs(raw);
    if (slugs.length === 0) {
        // An empty tray must remain empty. Invalid input never falls through to
        // the service's featured-college fallback.
        if (raw.some(value => value.trim())) {
            return Response.json({ error: 'No valid college slugs supplied.' }, { status: 400, headers: noStore });
        }
        return Response.json({ colleges: [] }, { headers: noStore });
    }

    try {
        const colleges = await withHealthyReads(() => getMiniColleges(slugs));
        return Response.json({ colleges }, {
            headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300', 'X-Content-Type-Options': 'nosniff' },
        });
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        // A temporary read failure is not a healthy empty catalogue result.
        return Response.json({ colleges: [], unavailable: true, error: 'College details are temporarily unavailable.' }, { status: 503, headers: noStore });
    }
}
