import { notFound } from 'next/navigation';
import { SITEMAP_SHARDS, type SitemapShard } from '@/config/sitemap';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { SITEMAP_HEADERS, renderUrlSet } from '@/services/sitemap-xml';
import { getSitemapShard } from '@/services/sitemap.service';

/**
 * Child sitemaps at `/sitemaps/<shard>.xml`, one per entity group.
 *
 * Sharding keeps each document far inside the 50,000-URL / 50 MB limit and lets
 * a crawler re-fetch only the section that changed. `/sitemap.xml` is the index
 * that links them.
 */
// Explicit shared HTTP cache headers below; no durable Next.js route ISR.
export const revalidate = 0;

export async function GET(
    _request: Request,
    { params }: { params: Promise<{ shard: string }> },
): Promise<Response> {
    const { shard: raw } = await params;

    // The `.xml` suffix keeps the URL conventional; the shard id is the stem.
    const id = raw.replace(/\.xml$/i, '');
    if (!(SITEMAP_SHARDS as readonly string[]).includes(id)) notFound();

    try {
        const entries = await withHealthyReads(() => getSitemapShard(id as SitemapShard));
        return new Response(renderUrlSet(entries), { headers: SITEMAP_HEADERS });
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        return new Response(renderUrlSet([]), {
            headers: { ...SITEMAP_HEADERS, 'Cache-Control': 'no-store' },
        });
    }
}
