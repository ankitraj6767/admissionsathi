import { getStaticSitemapEntries } from '@/config/sitemap';
import { renderUrlSet, SITEMAP_HEADERS } from '@/services/sitemap-xml';

export const dynamic = 'force-static';
export const revalidate = false;

export function GET(): Response {
    return new Response(renderUrlSet(getStaticSitemapEntries()), { headers: SITEMAP_HEADERS });
}
