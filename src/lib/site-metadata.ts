import { buildManifest, manifestVersion } from '@/lib/web-manifest';
import type { Metadata } from 'next';
import { siteConfig } from '@/config/site';
import { resolveBranding } from '@/lib/branding';

/** Build-only metadata uses defaults; normal layouts can pass saved branding. */
export function siteMetadata(settings: Record<string, unknown> = {}): Metadata {
    const branding = resolveBranding(settings);
    const configuredDescription = settings['seo.defaultDescription'];
    const description = typeof configuredDescription === 'string' && configuredDescription.length > 0
        ? configuredDescription
        : siteConfig.description;

    return {
        metadataBase: new URL(siteConfig.url),
        title: {
            default: `${branding.name} — ${branding.tagline}`,
            template: `%s | ${branding.name}`,
        },
        description,
        applicationName: branding.name,
        manifest: `/manifest.webmanifest?v=${manifestVersion(buildManifest(branding, description))}`,
        keywords: [
            'college admission',
            'career counselling',
            'college predictor',
            'entrance exams',
            'education loan',
            'scholarships',
            'courses in India',
        ],
        authors: [{ name: branding.name }],
        icons: {
            icon: [{ url: branding.faviconUrl }],
            shortcut: [{ url: branding.faviconUrl }],
            apple: [{ url: branding.faviconUrl }],
        },
        openGraph: {
            type: 'website',
            locale: siteConfig.locale,
            url: siteConfig.url,
            siteName: branding.name,
            title: `${branding.name} — ${branding.tagline}`,
            description,
        },
        twitter: {
            card: 'summary_large_image',
            site: siteConfig.twitter,
        },
        robots: { index: true, follow: true },
        alternates: { canonical: '/' },
    };
}
