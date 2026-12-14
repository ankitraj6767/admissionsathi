import { buildManifest, manifestVersion } from '@/lib/web-manifest';
import { siteConfig } from '@/config/site';
import { getSettings, readString } from '@/services/settings.service';
import { resolveBranding } from '@/lib/branding';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';

export const dynamic = 'force-dynamic';

async function loadManifest() {
    const settings = await getSettings();
    return buildManifest(resolveBranding(settings), readString(settings, 'seo.defaultDescription', siteConfig.description));
}

/** The manifest uses public branding and can be served directly from the CDN. */
export async function GET(request: Request): Promise<Response> {
    const headers = { 'Content-Type': 'application/manifest+json; charset=utf-8' };
    try {
        const manifest = await withHealthyReads(loadManifest);
        // Only cache an exact content match for a day. Old URLs and the stable
        // installed-app endpoint must still pick up branding changes promptly.
        const query = new URL(request.url).search;
        const cacheControl = query === `?v=${manifestVersion(manifest)}`
            ? 'public, max-age=3600, s-maxage=86400'
            : query ? 'no-store' : 'public, max-age=60, s-maxage=21600';
        return Response.json(manifest, {
            headers: { ...headers, 'Cache-Control': cacheControl, 'Vercel-Cache-Tag': 'as-public-settings' },
        });
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        return Response.json(error.getFallback(), { headers: { ...headers, 'Cache-Control': 'no-store' } });
    }
}
