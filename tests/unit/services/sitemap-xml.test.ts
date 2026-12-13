import { afterEach, describe, expect, it, vi } from 'vitest';
import { absoluteUrl } from '@/lib/utils';
import { getStaticSitemapEntries, SITEMAP_SHARDS, type SitemapEntry } from '@/config/sitemap';
import { renderSitemapIndex, renderUrlSet } from '@/services/sitemap-xml';

vi.mock('@/lib/utils', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/utils')>();
    return { ...actual, absoluteUrl: vi.fn(actual.absoluteUrl) };
});

afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
});

describe('sitemap XML', () => {
    it('keeps every canonical shard in order', () => {
        vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://admissions.example/');
        const urls = [...renderSitemapIndex().matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
        expect(urls).toEqual(SITEMAP_SHARDS.map((shard) => `https://admissions.example/sitemaps/${shard}.xml`));
    });

    it('only advertises the canonical college shard and omits the noindex search page', () => {
        const index = renderSitemapIndex();
        expect(index).toContain('/sitemaps/colleges.xml');
        expect(index).not.toContain('/sitemaps/college-tabs.xml');
        expect(getStaticSitemapEntries().map((row) => row.url)).not.toContain('/search');
    });

    it('preserves URL escaping, dates, priority and relative paths', () => {
        vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://admissions.example/');
        const entries: SitemapEntry[] = [
            { url: '/colleges/r&d?<x>="a\'b"', lastModified: new Date('2026-12-06T18:30:00Z'), priority: 0, changeFrequency: 'weekly' },
            { url: 'exams/ailet', lastModified: new Date(NaN) },
        ];
        expect(renderUrlSet(entries)).toBe([
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            '  <url>',
            '    <loc>https://admissions.example/colleges/r&amp;d?&lt;x&gt;=&quot;a&apos;b&quot;</loc>',
            '    <lastmod>2026-12-06T18:30:00.000Z</lastmod>',
            '    <changefreq>weekly</changefreq>',
            '    <priority>0.0</priority>',
            '  </url>',
            '  <url>',
            '    <loc>https://admissions.example/exams/ailet</loc>',
            '  </url>',
            '</urlset>',
            '',
        ].join('\n'));
    });

    it('resolves the canonical origin only once for a large shard', () => {
        const entries = Array.from({ length: 1_000 }, (_, i) => ({ url: `/colleges/sample-${i}` }));
        const xml = renderUrlSet(entries);
        expect(xml.match(/<loc>/g)).toHaveLength(1_000);
        expect(absoluteUrl).toHaveBeenCalledTimes(1);
    });

    it('resolves the origin afresh for each document', () => {
        vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://first.example');
        expect(renderUrlSet([{ url: '/exams' }])).toContain('https://first.example/exams');
        vi.stubEnv('NEXT_PUBLIC_SITE_URL', '');
        vi.stubEnv('NEXT_PUBLIC_VERCEL_PROJECT_PRODUCTION_URL', 'production.example');
        expect(renderUrlSet([{ url: '/exams' }])).toContain('https://production.example/exams');
        expect(renderSitemapIndex()).not.toContain('first.example');
    });
});
