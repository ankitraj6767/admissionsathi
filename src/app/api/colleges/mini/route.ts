import type { NextRequest } from 'next/server';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { getMiniColleges } from '@/services/mini-college.service';

export const runtime = 'nodejs';

/** Hydrates selections stored in the browser. The records are public. */
export async function GET(request: NextRequest) {
    const slugs = (request.nextUrl.searchParams.get('slugs') ?? '').split(',');

    try {
        const colleges = await withHealthyReads(() => getMiniColleges(slugs));
        return Response.json({ colleges }, {
            headers: { 'Cache-Control': 'public, max-age=60, s-maxage=60, stale-while-revalidate=300' },
        });
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        return Response.json({ colleges: error.getFallback() }, { headers: { 'Cache-Control': 'no-store' } });
    }
}
