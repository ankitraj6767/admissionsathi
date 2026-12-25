import { describe, expect, it } from 'vitest';
import { MEDIA_REFERENCE_FAMILIES, mediaUrlAliases } from '@/lib/admin/media-references';

describe('media reference aliases and scope', () => {
    it('uses exact stored safe URL and configured same-origin local alias, never arbitrary domain guessing', () => {
        const origin = 'https://admissions.example.org';
        expect(mediaUrlAliases({ url: '/uploads/college/logo.png', secureUrl: '/uploads/college/logo.png', mimeType: 'image/png' }, origin)).toEqual([
            '/uploads/college/logo.png', origin + '/uploads/college/logo.png',
        ]);
        expect(mediaUrlAliases({ url: origin + '/uploads/college/logo.png', mimeType: 'image/png' }, origin)).toEqual([
            origin + '/uploads/college/logo.png', '/uploads/college/logo.png',
        ]);
        expect(mediaUrlAliases({ url: 'https://res.cloudinary.com/demo/image/upload/logo.png', mimeType: 'image/png' }, origin)).toEqual([
            'https://res.cloudinary.com/demo/image/upload/logo.png',
        ]);
    });

    it('never searches unsafe, credentials, signed, SVG or unrecognized-origin legacy URLs', () => {
        const origin = 'https://admissions.example.org';
        for (const url of ['javascript:alert(1)', 'https://evil.example/uploads/a.png', 'https://user:pass@admissions.example.org/uploads/a.png',
            'https://admissions.example.org/uploads/a.png?secret=value', '/uploads/../a.png', 'https:///admissions.example.org/uploads/a.png', 'https://admissions.example.org/uploads/old/../a.png',
            'https://admissions.example.org\\uploads\\a.png', '/uploads/a.svg']) {
            expect(mediaUrlAliases({ url }, origin)).toEqual([]);
        }
        expect(mediaUrlAliases({ url: '/uploads/logo.png', mimeType: 'image/svg+xml' }, origin)).toEqual([]);
    });

    it('uses a fixed public CMS scope and never includes private user records or arbitrary raw HTML', () => {
        expect(MEDIA_REFERENCE_FAMILIES.map(family => family.model)).toEqual([
            'College', 'Course', 'Article', 'NewsPost', 'Resource', 'NavigationItem', 'HomepageSection', 'StaticPage', 'SiteSetting',
        ]);
        const fields = MEDIA_REFERENCE_FAMILIES.flatMap(family => family.fields.map(field => field.path));
        expect(fields).toContain('gallery.mediaId');
        expect(fields).toContain('draftConfig.heroImage.mediaId');
        expect(fields).toContain('seo.ogImage');
        expect(fields).not.toContain('contentHtml');
        expect(fields).not.toContain('revisions');
        expect(MEDIA_REFERENCE_FAMILIES.find(family => family.key === 'settings')?.filter).toMatchObject({ isPublic: true, isSecret: false });
    });
});
