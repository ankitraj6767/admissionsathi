import { safeWebUrl } from '@/lib/url';

/** Stored maps are iframe content, not arbitrary links. Only known map embed routes. */
export function safeMapEmbedUrl(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const href = safeWebUrl(value);
    if (!href) return null;
    const url = new URL(href);
    if (url.protocol !== 'https:' || url.port) return null;
    const google = ['google.com', 'www.google.com', 'maps.google.com', 'google.co.in', 'www.google.co.in', 'maps.google.co.in'];
    if (google.includes(url.hostname)) {
        if (url.pathname === '/maps/embed' || /^\/maps\/embed\/v1\/(?:place|view|directions|streetview|search)$/.test(url.pathname)) return url.href;
        if (url.pathname === '/maps' && url.searchParams.get('output') === 'embed') return url.href;
    }
    if (['openstreetmap.org', 'www.openstreetmap.org'].includes(url.hostname) && url.pathname === '/export/embed.html') return url.href;
    return null;
}
