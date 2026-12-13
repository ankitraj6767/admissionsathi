import 'server-only';
import { createHash } from 'node:crypto';
import type { MetadataRoute } from 'next';
import { siteConfig } from '@/config/site';
import type { BrandingConfig } from '@/lib/branding';

export function buildManifest(branding: BrandingConfig, description: string): MetadataRoute.Manifest {
    return {
        name: `${branding.name} — ${branding.tagline}`,
        short_name: branding.name,
        description,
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

// Include the complete document so edits to settings and changes in code
// both produce a new URL. No private settings enter the hash.
export function manifestVersion(manifest: MetadataRoute.Manifest) {
    return createHash('sha256').update(JSON.stringify(manifest)).digest('hex').slice(0, 24);
}
