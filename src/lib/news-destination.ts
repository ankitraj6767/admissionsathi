import { safeHref, safeWebUrl } from '@/lib/url';

/** Admin-entered links are labelled linked sources, not automatically official notices. */
export function publicNewsSource(value?: string | null): string | null {
    const href = safeWebUrl(value);
    if (!href || !/^https?:\/\//i.test(href)) return null;
    try {
        const url = new URL(href);
        if (!url.hostname || url.username || url.password || !['http:', 'https:'].includes(url.protocol)) return null;
        return url.href;
    } catch {
        return null;
    }
}

/** Accept real in-site paths, never a disguised protocol-relative destination. */
export function publicNewsInternalPath(value?: string | null, canonicalSiteUrl?: string): string | null {
    const href = safeHref(value);
    if (!href || href.startsWith('//')) return null;
    try {
        const origin = canonicalSiteUrl ? new URL(canonicalSiteUrl).origin : 'https://admissionsathi.invalid';
        const path = href.startsWith('/') ? href : canonicalSiteUrl ? publicNewsSource(href) : null;
        if (!path) return null;
        const url = new URL(path, origin);
        return url.origin === origin ? url.pathname + url.search + url.hash : null;
    } catch {
        return null;
    }
}
