import { siteConfig } from '@/config/site';

/** No guessed timezone or rollover dates. A date-only source remains a date,
 * and a precise source must contain an explicit timezone or be a Date. */
export function structuredDate(value?: string | Date | null): string | undefined {
    if (!value) return undefined;
    if (value instanceof Date) return Number.isFinite(value.getTime()) ? value.toISOString() : undefined;
    if (typeof value !== 'string') return undefined;
    if (!/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return undefined;
    const day = value.slice(0, 10);
    const date = new Date(day + 'T00:00:00Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) return undefined;
    if (value.length === 10) return day;
    if (/T24:/.test(value)) return undefined;
    const timestamp = new Date(value);
    return Number.isFinite(timestamp.getTime()) ? timestamp.toISOString() : undefined;
}

export function structuredPublicationDates(published?: string | Date | null, updated?: string | Date | null): { datePublished?: string; dateModified?: string } {
    const datePublished = structuredDate(published);
    const modified = structuredDate(updated);
    const dateModified = modified && (!datePublished || Date.parse(modified) >= Date.parse(datePublished)) ? modified : undefined;
    return { datePublished, dateModified };
}

/** Root-relative local URLs and valid HTTP(S) resources only; no credentials,
 * external protocol-relative routes or non-web schemes in machine-readable data. */
export function structuredWebUrl(value?: string | null): string | undefined {
    if (typeof value !== 'string' || !value.trim() || /[\u0000-\u0020\u007f\\]/.test(value.trim())) return undefined;
    const raw = value.trim();
    if (raw.startsWith('//') || (!raw.startsWith('/') && !/^https?:\/\//i.test(raw))) return undefined;
    try {
        const url = new URL(raw, siteConfig.url);
        if (!url.hostname || url.username || url.password || !['https:', 'http:'].includes(url.protocol)) return undefined;
        return url.href;
    } catch { return undefined; }
}

/** The site's canonical namespace is always local, not an admin-authored
 * external URL. Preserve legitimate query-based pagination. */
export function localCanonicalPath(value: string): string | undefined {
    if (!value || /[\u0000-\u0020\u007f\\]/.test(value) || value.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(value)) return undefined;
    try {
        const base = new URL(siteConfig.url);
        const url = new URL(value.startsWith('/') ? value : '/' + value, base);
        return url.origin === base.origin ? url.pathname + url.search : undefined;
    } catch { return undefined; }
}
