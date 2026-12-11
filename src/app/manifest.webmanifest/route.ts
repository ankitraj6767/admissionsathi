import type { MetadataRoute } from 'next';
import { siteConfig } from '@/config/site';
import { getSettings, readString } from '@/services/settings.service';
import { resolveBranding } from '@/lib/branding';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';

export const dynamic = 'force-dynamic';

async function buildManifest(): Promise<MetadataRoute.Manifest> {
    const settings = await getSettings();
    const branding = resolveBranding(settings);

    return {
        name: `${branding.name} — ${branding.tagline}`,
        short_name: branding.name,
        description: readString(
            settings,
            'seo.defaultDescription',
            siteConfig.description,
        ),
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait-primary',
        background_color: '#F5F8FD',
        theme_color: siteConfig.themeColor,
        lang: 'en-IN',
        categories: ['education', 'productivity'],
        icons: [
            { src: branding.logoUrl, sizes: 'any', purpose: 'any' },
            { src: branding.faviconUrl, sizes: 'any', purpose: 'maskable' },
        ],
        shortcuts: [
            { name: 'Find Colleges', url: '/colleges' },
            { name: 'College Predictor', url: '/predictors' },
            { name: 'Book Free Counselling', url: '/book-counselling' },
        ],
    };
}

/** The manifest uses public branding and can be served directly from the CDN. */
export async function GET(): Promise<Response> {
    const headers = { 'Content-Type': 'application/manifest+json; charset=utf-8' };
    try {
        const manifest = await withHealthyReads(buildManifest);
        return Response.json(manifest, {
            headers: { ...headers, 'Cache-Control': 'public, max-age=60, s-maxage=300' },
        });
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        return Response.json(error.getFallback(), { headers: { ...headers, 'Cache-Control': 'no-store' } });
    }
}
