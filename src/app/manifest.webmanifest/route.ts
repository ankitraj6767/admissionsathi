import { buildManifest } from '@/lib/web-manifest';
import { siteConfig } from '@/config/site';
import { getSettings, readString } from '@/services/settings.service';
import { resolveBranding } from '@/lib/branding';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';

export const dynamic = 'force-static';

async function loadManifest() {
    const settings = process.env.NEXT_PHASE === 'phase-production-build' && !process.env.MONGODB_URI
        ? {} : await getSettings();
    return buildManifest(resolveBranding(settings), readString(settings, 'seo.defaultDescription', siteConfig.description));
}

/** The manifest uses public branding and can be served directly from the CDN. */
export async function GET(): Promise<Response> {
    const headers = { 'Content-Type': 'application/manifest+json; charset=utf-8' };
    try {
        const manifest = await withHealthyReads(loadManifest);
        // All version query strings refer to this deployment's immutable file.
        const cacheControl = 'public, max-age=60, s-maxage=21600';
        return Response.json(manifest, {
            headers: { ...headers, 'Cache-Control': cacheControl, 'Vercel-Cache-Tag': 'as-public-settings' },
        });
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        return Response.json(error.getFallback(), { headers: { ...headers, 'Cache-Control': 'no-store' } });
    }
}
