/**
 * Safety and presentation helpers for admin-authored URLs.
 *
 * Editors type these into the console (college website, brochure, apply link,
 * official exam site), and they end up in an `href`. An unchecked `href` is a
 * script-execution sink via `javascript:` and a tabnabbing risk when it opens in
 * a new tab, so every such link is funnelled through here.
 *
 * Dependency-free and free of `server-only` so the admin field can validate a
 * pasted URL in the browser with exactly the rules the server enforces on write.
 */

/** Schemes a link may use. `javascript:` and `data:` are absent on purpose. */
export const LINK_SCHEMES = ['http', 'https', 'mailto', 'tel'] as const;

/** Schemes allowed for a field that must point at a real web page. */
export const WEB_SCHEMES = ['http', 'https'] as const;

/**
 * Rejects characters browsers ignore or reinterpret when resolving a scheme.
 * `java\tscript:` and `java\0script:` are both read as `javascript:`.
 */
function normalise(value: string): string {
    // Reject rather than reinterpret controls or backslash separators. WHATWG
    // treats backslashes in HTTP and relative addresses as slash separators.
    return /[\u0000-\u001F\u007F-\u009F\\]/.test(value) ? '' : value.trim();
}

const LINK_BASE = 'https://cms-relative.invalid';

/** Root-relative redirect paths only, including safe query/fragment suffixes. */
export function safeInternalPath(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const cleaned = normalise(value);
    if (!cleaned.startsWith('/') || cleaned.startsWith('//')) return null;
    // Repeated encoding should not introduce a path separator at the beginning,
    // a backslash or a control character when a framework decodes URL segments.
    let path = cleaned.split(/[?#]/, 1)[0];
    for (let depth = 0; depth < 3; depth++) {
        if (path.startsWith('//') || /[\u0000-\u001F\u007F-\u009F\\]/.test(path)) return null;
        let next: string;
        try { next = decodeURIComponent(path); } catch { return null; }
        if (next === path) break;
        path = next;
    }
    if (path.startsWith('//') || /[\u0000-\u001F\u007F-\u009F\\]/.test(path) || /%(?:25|2f|5c|0[0-9a-f]|1[0-9a-f])/i.test(path)) return null;
    try {
        const parsed = new URL(cleaned, LINK_BASE);
        const decoded = new URL(path, LINK_BASE);
        return parsed.origin === LINK_BASE && decoded.origin === LINK_BASE
            && !parsed.pathname.startsWith('//') && !decoded.pathname.startsWith('//') ? cleaned : null;
    } catch { return null; }
}

function safeExplicitWebUrl(value: string): string | null {
    if (!/^https?:\/\//i.test(value) || /^https?:\/\/\//i.test(value)) return null;
    try {
        const parsed = new URL(value);
        return parsed.hostname && !parsed.username && !parsed.password ? value : null;
    } catch { return null; }
}

/** Rich-text links also support ordinary document-relative paths without guessing a domain. */
export function safeRichTextHref(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const cleaned = normalise(value);
    if (!cleaned) return null;
    if (cleaned.startsWith('/')) return safeInternalPath(cleaned);
    if (/^[#?]/.test(cleaned)) return cleaned;
    const scheme = schemeOf(cleaned);
    if (scheme === 'http' || scheme === 'https') return safeExplicitWebUrl(cleaned);
    if (scheme === 'mailto' || scheme === 'tel') return cleaned;
    if (scheme) return null;
    try { return new URL(cleaned, LINK_BASE).origin === LINK_BASE ? cleaned : null; } catch { return null; }
}

function schemeOf(value: string): string | undefined {
    return /^([a-z][a-z0-9+.-]*):/i.exec(value)?.[1]?.toLowerCase();
}

/**
 * Returns a safe `href`, or `null` when the value must not be linked.
 *
 * Returning `null` rather than a sanitised string is deliberate: the caller then
 * has to decide between rendering plain text and rendering nothing, instead of
 * silently emitting a link to somewhere unintended.
 */
export function safeHref(value?: string | null): string | null {
    if (typeof value !== 'string' || !value) return null;

    const cleaned = normalise(value);
    if (!cleaned) return null;

    // Protocol-relative inherits the page scheme and resolves off-site.
    if (cleaned.startsWith('//')) return null;

    // Relative and anchor links are in-app and carry no scheme.
    if (cleaned.startsWith('/')) return safeInternalPath(cleaned);
    if (/^[#?]/.test(cleaned)) return cleaned;

    const scheme = schemeOf(cleaned);

    if (!scheme) {
        /*
         * A bare "example.org" is what an editor most often types into a website
         * field. Treated as https rather than rejected, because rejecting it would
         * mean the value is stored and then silently never linked.
         */
        return /^[a-z0-9-]+(\.[a-z0-9-]+)+(?=[/?#:]|$)/i.test(cleaned) ? safeExplicitWebUrl(`https://${cleaned}`) : null;
    }

    if (scheme === 'http' || scheme === 'https') return safeExplicitWebUrl(cleaned);
    return scheme === 'mailto' || scheme === 'tel' ? cleaned : null;
}

/**
 * Same as `safeHref` but restricted to real web pages — no `mailto:`/`tel:` and
 * no relative paths. Used to validate admin `url` fields on write.
 */
export function safeWebUrl(value?: string | null): string | null {
    const href = safeHref(value);
    if (!href) return null;

    const scheme = schemeOf(href);
    return scheme && (WEB_SCHEMES as readonly string[]).includes(scheme) ? href : null;
}

/** True when following the link leaves the site. */
export function isExternalHref(href: string): boolean {
    return /^https?:\/\//i.test(href);
}

/**
 * Host without `www.`, for showing an editor (and a visitor) where a link goes.
 * Falls back to the raw value so a display string is always available.
 */
export function displayHost(value?: string | null): string {
    const href = safeHref(value);
    if (!href) return '';

    try {
        return new URL(href).hostname.replace(/^www\./i, '');
    } catch {
        return href;
    }
}

/** CMS navigation and CTA destinations cannot launch arbitrary native schemes. */
export function safeCmsDestination(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const href = safeHref(value);
    return href && (/^[\/#?]/.test(href) || /^https?:\/\//i.test(href)) ? href : null;
}
