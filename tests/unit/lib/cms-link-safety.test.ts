import { describe, expect, it } from 'vitest';
import { safeCmsDestination, safeHref, safeInternalPath, safeRichTextHref, safeWebUrl } from '@/lib/url';
import { safeMapEmbedUrl } from '@/lib/map-embed';
import { sanitizeRichText } from '@/lib/html/sanitize';
import { parseSectionConfig, safeSectionConfig, updateHomepageSectionSchema } from '@/schemas/homepage.schema';

describe('CMS destination boundaries', () => {
    it.each([
        '/\\evil.test/x', '\\evil.test/x', '//evil.test/x', '/%2fevil.test', '/%252fevil.test', '/%5cevil.test',
        '/a/..//evil.test', '/a%2f..%2f%2fevil.test', '/a\r\nLocation: https://evil.test', 'https:evil.test', 'https:///evil.test',
        'https://safe.test@evil.test', 'https://user:password@evil.test', 'javascript:alert(1)', 'data:text/html,x',
    ])('rejects browser-ambiguous or unsafe href %s', value => {
        expect(safeHref(value)).toBeNull();
        expect(safeCmsDestination(value)).toBeNull();
        expect(safeRichTextHref(value)).toBeNull();
    });

    it('retains internal, HTTPS, contact and safe document-relative links', () => {
        expect(safeInternalPath('/colleges?q=law#results')).toBe('/colleges?q=law#results');
        expect(safeInternalPath('/a%20b')).toBe('/a%20b');
        expect(safeInternalPath('https://example.org')).toBeNull();
        expect(safeWebUrl('www.example.org/admissions')).toBe('https://www.example.org/admissions');
        expect(safeRichTextHref('../documents/fee.pdf')).toBe('../documents/fee.pdf');
        expect(safeRichTextHref('mailto:info@example.org')).toBe('mailto:info@example.org');
        expect(safeCmsDestination('mailto:info@example.org')).toBeNull();
    });

    it('uses the existing rich text policy and preserves a safe table/heading anchor', () => {
        const html = sanitizeRichText('<h2 id="entry-dates" onclick="alert(1)">Dates</h2><table><tbody><tr><td>1</td></tr></tbody></table><a href="#entry-dates">Back</a><a href="/\\evil.test">Unsafe</a><a href="https://info.edu/admissions">Official</a><script>alert(1)</script>')!;
        expect(html).toContain('<h2 id="entry-dates">Dates</h2>');
        expect(html).toContain('<table>');
        expect(html).toContain('href="#entry-dates"');
        expect(html).toContain('href="https://info.edu/admissions"');
        expect(html).toContain('rel="noopener noreferrer nofollow"');
        expect(html).not.toMatch(/evil\.test|onclick|<script>|alert\(1\)/);
        expect(sanitizeRichText('<h2 id="location">Heading</h2>')).not.toContain('id=');
    });

    it('rejects nested unsafe CTA and source links, falling back only to packaged config', () => {
        const malicious = { cards: [{ title: 'Unsafe', icon: 'Link', url: 'javascript:alert(1)' }] };
        const fallback = { cards: [{ title: 'Safe', icon: 'Link', url: '/colleges' }] };
        expect(() => parseSectionConfig('quick_actions', malicious)).toThrow();
        expect(safeSectionConfig('quick_actions', malicious, fallback)).toEqual(fallback);
        expect(updateHomepageSectionSchema.safeParse({ key: 'quick_actions', ctaUrl: '/\\evil.test' }).success).toBe(false);
        expect(updateHomepageSectionSchema.parse({ key: 'quick_actions', ctaUrl: 'https://official.edu' }).ctaUrl).toBe('https://official.edu');
    });

    it('only allows exact known HTTPS map embed origins and paths', () => {
        expect(safeMapEmbedUrl('https://www.google.com/maps?q=Delhi&output=embed')).toContain('output=embed');
        expect(safeMapEmbedUrl('https://www.google.com/maps/embed?pb=safe')).toContain('/maps/embed');
        expect(safeMapEmbedUrl('https://www.openstreetmap.org/export/embed.html?bbox=1')).toContain('openstreetmap.org');
        for (const url of ['javascript:alert(1)', 'data:text/html,x', 'https://evil.test/maps/embed', 'https://www.google.com.evil.test/maps/embed',
            'https://www.google.com/url?q=https://evil.test', 'https://www.google.com/maps', 'http://www.google.com/maps/embed', 'https://user:pass@www.google.com/maps/embed']) expect(safeMapEmbedUrl(url)).toBeNull();
    });
});
