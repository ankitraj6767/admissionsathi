import { describe, expect, it } from 'vitest';
import { siteMetadata } from '@/lib/site-metadata';
import { siteConfig } from '@/config/site';

describe('AdmissionSathi metadata without route ISR', () => {
    it('renders code-only metadata for framework fallback output', () => {
        const metadata = siteMetadata();
        expect(metadata.metadataBase?.href).toBe(new URL(siteConfig.url).href);
        expect(metadata.title).toEqual({
            default: `${siteConfig.name} — ${siteConfig.tagline}`,
            template: `%s | ${siteConfig.name}`,
        });
        expect(metadata.description).toBe(siteConfig.description);
        expect(metadata.alternates?.canonical).toBe('/');
    });

    it('still uses stored branding and SEO on request-time site layouts', () => {
        const metadata = siteMetadata({
            'site.name': 'Example admissions',
            'site.tagline': 'Find your course',
            'site.faviconUrl': '/brand/test-icon.svg',
            'seo.defaultDescription': 'A custom admissions description',
        });
        expect(metadata.title).toEqual({
            default: 'Example admissions — Find your course',
            template: '%s | Example admissions',
        });
        expect(metadata.description).toBe('A custom admissions description');
        expect(metadata.icons).toEqual({
            icon: [{ url: '/brand/test-icon.svg' }],
            shortcut: [{ url: '/brand/test-icon.svg' }],
            apple: [{ url: '/brand/test-icon.svg' }],
        });
        expect(metadata.openGraph?.siteName).toBe('Example admissions');
    });
});
