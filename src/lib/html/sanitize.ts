import 'server-only';
import sanitizeHtml from 'sanitize-html';
import { safeRichTextHref } from '@/lib/url';
import {
    ALLOWED_ATTRIBUTES,
    ALLOWED_SCHEMES,
    ALLOWED_TAGS,
    EMAIL_EXTRA_ATTRIBUTES,
    EMAIL_EXTRA_TAGS,
    TAG_REPLACEMENTS,
    isBlankHtml,
    type HtmlPolicy,
} from './policy';

/**
 * Authoritative HTML sanitiser. Runs on every write of admin-authored rich text.
 *
 * The browser editor also cleans content as it is typed and pasted, but that is a
 * convenience only — anything arriving at a Server Action is untrusted, including
 * a hand-crafted request that never went near the editor. This is the layer that
 * actually prevents stored XSS, which is why it lives behind `server-only` and is
 * applied inside the Zod schema rather than in the UI.
 */

/**
 * Tags whose *content* is discarded, not just unwrapped.
 * `textarea` and `option` are part of the library default and are kept here
 * because overriding `nonTextTags` replaces that default rather than extending it.
 */
const DISCARDED_TAGS = [
    'script',
    'style',
    'textarea',
    'option',
    'iframe',
    'object',
    'embed',
    'form',
    'input',
    'noscript',
];

/**
 * Rewrites `<a>` so an editor cannot create a link that reaches back into the
 * app or lends it ranking signal: `noopener` severs `window.opener`, and
 * `nofollow` stops arbitrary third parties inheriting authority. Internal links
 * keep their default behaviour so in-app navigation is not forced into a new tab.
 */
function transformAnchor(tagName: string, attribs: Record<string, string>) {
    const href = safeRichTextHref(attribs.href);
    if (!href) {
        const { href: _href, target: _target, rel: _rel, ...rest } = attribs;
        return { tagName, attribs: rest };
    }
    attribs = { ...attribs, href };
    const isExternal = /^https?:\/\//i.test(href);

    if (!isExternal) {
        const { target: _target, rel: _rel, ...internal } = attribs;
        return { tagName, attribs: internal };
    }

    return {
        tagName,
        attribs: { ...attribs, target: '_blank', rel: 'noopener noreferrer nofollow' },
    };
}

/**
 * `div`/`span` are unwrapped for web content but kept for email, where they are
 * the only available layout primitives.
 */
function transformHeading(tagName: string, attribs: Record<string, string>) {
    // Preserve editorial table-of-contents anchors, but not arbitrary attributes
    // or special DOM-clobbering names.
    const { id, ...rest } = attribs;
    const safeId = typeof id === 'string' && /^[a-z][a-z0-9-]{0,99}$/i.test(id)
        && !/^(?:constructor|prototype|__proto__|location|document|window|name|forms|images|attributes|children)$/i.test(id);
    return { tagName, attribs: safeId ? { ...rest, id } : rest };
}

function replacementsFor(policy: HtmlPolicy): Record<string, string> {
    const entries = Object.entries(TAG_REPLACEMENTS).filter(
        ([from, replacement]) =>
            replacement !== '' && !(policy === 'email' && (from === 'div' || from === 'span')),
    );
    return Object.fromEntries(entries);
}

function optionsFor(policy: HtmlPolicy): sanitizeHtml.IOptions {
    const isEmail = policy === 'email';

    return {
        allowedTags: [...ALLOWED_TAGS, ...(isEmail ? EMAIL_EXTRA_TAGS : [])],
        allowedAttributes: {
            ...Object.fromEntries(
                Object.entries(ALLOWED_ATTRIBUTES).map(([tag, attrs]) => [tag, [...attrs]]),
            ),
            ...(isEmail
                ? Object.fromEntries(
                    Object.entries(EMAIL_EXTRA_ATTRIBUTES).map(([tag, attrs]) => [
                        tag,
                        [...attrs, ...(ALLOWED_ATTRIBUTES[tag] ?? [])],
                    ]),
                )
                : {}),
        },
        allowedSchemes: [...ALLOWED_SCHEMES],
        // `//evil.com` would otherwise inherit the page's scheme and resolve.
        allowProtocolRelative: false,
        nonTextTags: DISCARDED_TAGS,
        // Even with `style` allowed, only these declarations survive — `style` is
        // otherwise a vector via `expression()` and `url(javascript:…)`.
        allowedStyles: isEmail
            ? {
                '*': {
                    color: [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i, /^[a-z-]+$/i],
                    'background-color': [/^#[0-9a-f]{3,8}$/i, /^rgb\(/i, /^[a-z-]+$/i],
                    'text-align': [/^(left|right|center|justify)$/],
                    'font-size': [/^\d+(\.\d+)?(px|em|rem|%|pt)$/],
                    'font-weight': [/^(normal|bold|[1-9]00)$/],
                    'font-family': [/^[\w\s,'"-]+$/],
                    padding: [/^[\d\s.]+(px|em|rem|%)?$/],
                    margin: [/^[\d\s.a-z]+$/],
                    border: [/^[\w\s#().,%-]+$/],
                    width: [/^\d+(\.\d+)?(px|em|rem|%)$/],
                    'line-height': [/^[\d.]+(px|em|rem|%)?$/],
                },
            }
            : undefined,
        transformTags: {
            // Unwrap presentational markup into its semantic equivalent rather
            // than deleting the words inside it.
            ...replacementsFor(policy),
            a: transformAnchor,
            h2: transformHeading, h3: transformHeading, h4: transformHeading,
            h1: (_, attribs) => transformHeading('h2', attribs),
            h5: (_, attribs) => transformHeading('h4', attribs),
            h6: (_, attribs) => transformHeading('h4', attribs),
        },
    };
}

const OPTIONS_BY_POLICY: Record<HtmlPolicy, sanitizeHtml.IOptions> = {
    web: optionsFor('web'),
    email: optionsFor('email'),
};

/**
 * Public display of older editor-authored image-only content. The web write
 * policy stays unchanged: arbitrary images, event attributes and embeds are
 * not accepted. Bundled brand assets and canonical local/public image-host
 * uploads are the only allowed image sources here.
 */
function safeDisplayImage(value: string | undefined): string | null {
    if (!value || value.length > 2000 || Array.from(value).some(char => char === '\\' || char.charCodeAt(0) <= 32)) return null;
    if (/^\/(?:brand|uploads)\/[a-z0-9_./-]+\.(?:png|jpe?g|webp|avif|gif|svg)$/i.test(value)
        && !value.includes('..') && !value.includes('//')
        && (!/\.svg$/i.test(value) || value.startsWith('/brand/'))) return value;
    try {
        const url = new URL(value);
        return url.protocol === 'https:' && !url.username && !url.password && !url.port
            && url.hostname === 'res.cloudinary.com'
            && /^\/[a-z0-9_-]+\/image\/upload\//i.test(url.pathname)
            && /\.(?:png|jpe?g|webp|avif|gif)$/i.test(url.pathname) ? url.href : null;
    } catch { return null; }
}
const webDisplayOptions: sanitizeHtml.IOptions = {
    ...OPTIONS_BY_POLICY.web,
    allowedTags: [...ALLOWED_TAGS, 'img'],
    allowedAttributes: { ...OPTIONS_BY_POLICY.web.allowedAttributes,
        img: ['src', 'alt', 'width', 'height', 'loading', 'decoding', 'referrerpolicy'] },
    transformTags: {
        ...OPTIONS_BY_POLICY.web.transformTags,
        img: (_, attrs) => {
            const src = safeDisplayImage(attrs.src);
            if (!src) return { tagName: 'span', attribs: {} };
            const dimension = (value: string | undefined) => value && /^\d{1,4}$/.test(value) && Number(value) > 0 && Number(value) <= 4096 ? value : undefined;
            const width = dimension(attrs.width), height = dimension(attrs.height);
            return { tagName: 'img', attribs: { src, alt: (attrs.alt ?? '').slice(0, 500), loading: 'lazy',
                decoding: 'async', referrerpolicy: 'no-referrer', ...(width ? { width } : {}), ...(height ? { height } : {}) } };
        },
    },
};
export function sanitizeDisplayHtml(value: unknown): string | undefined {
    if (typeof value !== 'string' || !value.trim()) return undefined;
    const cleaned = sanitizeHtml(value, webDisplayOptions).trim();
    return !isBlankHtml(cleaned) || /<img\b/i.test(cleaned) ? cleaned : undefined;
}

/**
 * Sanitises one rich-text value.
 *
 * Returns `undefined` when the content is blank once markup is removed, so an
 * editor that was focused and then cleared stores nothing rather than the
 * `<p><br></p>` that `contentEditable` leaves behind.
 */
export function sanitizeRichText(value: unknown, policy: HtmlPolicy = 'web'): string | undefined {
    if (typeof value !== 'string' || value.trim() === '') return undefined;

    const cleaned = sanitizeHtml(value, OPTIONS_BY_POLICY[policy]).trim();

    return isBlankHtml(cleaned) ? undefined : cleaned;
}

/**
 * Strips every tag, leaving text. For values that must never carry markup —
 * plain-text settings, meta descriptions, headings.
 */
export function stripHtmlTags(value: unknown): string {
    if (typeof value !== 'string') return '';
    return sanitizeHtml(value, { allowedTags: [], allowedAttributes: {} }).trim();
}
