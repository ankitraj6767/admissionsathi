import { safeLibraryMediaUrl } from '@/lib/storage/policy';

export const MEDIA_REFERENCE_LIMIT = 50;
export const MEDIA_REFERENCE_MAX_TIME_MS = 2500;

export type MediaFieldKind = 'id' | 'url';
export type MediaField = { path: string; kind: MediaFieldKind };
const id = (path: string): MediaField => ({ path, kind: 'id' });
const url = (path: string): MediaField => ({ path, kind: 'url' });
const image = (path: string): MediaField[] => [id(path + '.mediaId'), url(path + '.url')];

export type ReferenceFamily = {
    key: string; label: string; permission: import('@/config/permissions').Permission; model: string;
    titleField: string; fields: MediaField[]; filter: Record<string, unknown>; editorPath: string; directEditor: boolean;
};

const nonDeleted = { isDeleted: { $ne: true } };
const homeFields = (prefix: string): MediaField[] => [
    ...image(prefix + '.heroImage'), ...image(prefix + '.heroImageMobile'),
    url(prefix + '.popularSearches.url'), url(prefix + '.cards.url'), url(prefix + '.groups.ctaUrl'),
    url(prefix + '.groups.items.url'), url(prefix + '.columns.links.url'),
    url(prefix + '.trustStats.sourceUrl'), url(prefix + '.highlights.sourceUrl'), url(prefix + '.stats.sourceUrl'),
];
export const MEDIA_REFERENCE_FAMILIES: ReferenceFamily[] = [
    { key: 'colleges', label: 'College profiles', permission: 'college.read', model: 'College', titleField: 'name', filter: nonDeleted,
        editorPath: '/admin/colleges', directEditor: true, fields: [...image('logo'), ...image('banner'), ...image('gallery'), url('gallery.thumbnailUrl'), url('gallery.embedUrl'), url('brochureUrl'), url('videoUrl'), url('seo.ogImage')] },
    { key: 'courses', label: 'Courses', permission: 'course.read', model: 'Course', titleField: 'name', filter: nonDeleted,
        editorPath: '/admin/courses', directEditor: true, fields: [...image('heroImage'), url('seo.ogImage')] },
    { key: 'articles', label: 'Articles', permission: 'article.read', model: 'Article', titleField: 'title', filter: nonDeleted,
        editorPath: '/admin/articles', directEditor: true, fields: [...image('featuredImage'), url('seo.ogImage')] },
    { key: 'news', label: 'News & updates', permission: 'article.read', model: 'NewsPost', titleField: 'title', filter: nonDeleted,
        editorPath: '/admin/news', directEditor: true, fields: [url('externalUrl'), url('internalUrl'), url('seo.ogImage')] },
    { key: 'resources', label: 'Learning resources', permission: 'article.read', model: 'Resource', titleField: 'title', filter: nonDeleted,
        editorPath: '/admin/resources', directEditor: true, fields: [...image('thumbnail'), url('fileUrl'), url('externalUrl'), url('videoUrl'), url('seo.ogImage')] },
    { key: 'navigation', label: 'Public navigation menus', permission: 'navigation.manage', model: 'NavigationItem', titleField: 'label',
        filter: { menuKey: { $in: ['header', 'footer', 'legal'] }, visibility: { $in: ['public', 'guest', 'authenticated'] } },
        editorPath: '/admin/navigation', directEditor: false, fields: [url('url')] },
    { key: 'homepage', label: 'Homepage sections (stored and draft)', permission: 'homepage.manage', model: 'HomepageSection', titleField: 'name', filter: {},
        editorPath: '/admin/homepage', directEditor: false, fields: [url('ctaUrl'), ...homeFields('config'), ...homeFields('draftConfig')] },
    { key: 'pages', label: 'Standalone page SEO media', permission: 'page.manage', model: 'StaticPage', titleField: 'title', filter: nonDeleted,
        editorPath: '/admin/pages', directEditor: true, fields: [url('seo.ogImage')] },
    { key: 'settings', label: 'Public media settings', permission: 'settings.manage', model: 'SiteSetting', titleField: 'label',
        filter: { isPublic: true, isSecret: false, key: { $in: ['site.logoUrl', 'site.logoDarkUrl', 'site.faviconUrl', 'whatsapp.qrImageUrl'] } },
        editorPath: '/admin/settings', directEditor: false, fields: [url('value')] },
];

/**
 * Only the asset's own stored, safe public URLs and a configured canonical
 * same-origin alias of /uploads. Never fetch a file or infer a CDN transform.
 * Unsafe legacy addresses are deliberately not searched or exposed.
 */
export function mediaUrlAliases(asset: { url?: unknown; secureUrl?: unknown; mimeType?: string }, canonicalSiteUrl: string): string[] {
    let canonical: URL | null = null;
    try {
        const parsed = new URL(canonicalSiteUrl);
        if (parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port && parsed.pathname === '/' && !parsed.search && !parsed.hash) canonical = parsed;
    } catch { /* No trustworthy origin configured. */ }
    const candidates = new Set<string>();
    for (const value of [asset.url, asset.secureUrl]) {
        if (typeof value !== 'string' || !value || value.length > 2000 || /[\\\u0000-\u001f\u007f]/.test(value)) continue;
        let safe = safeLibraryMediaUrl(value, asset.mimeType);
        // A copied absolute local URL may predate normalization.
        if (!safe && canonical && /^https:\/\/[^/]/i.test(value)) {
            try {
                const parsed = new URL(value);
                if (parsed.origin === canonical.origin && !parsed.username && !parsed.password && !parsed.search && !parsed.hash) {
                    const rawPath = /^https:\/\/[^/?#]+(\/[^?#]*)$/i.exec(value)?.[1];
                    safe = safeLibraryMediaUrl(rawPath, asset.mimeType);
                }
            } catch { /* Invalid URL; ID-only lookup remains available. */ }
        }
        if (!safe) continue;
        candidates.add(value);
        candidates.add(safe);
        if (safe.startsWith('/uploads/') && canonical) candidates.add(new URL(safe, canonical.origin).href);
    }
    return [...candidates];
}
