import 'server-only';
import {
    findExactRedirect,
    incrementRedirectHitBySource,
    listActiveRedirectRules,
    listRegexRedirects,
} from '@/db/repositories/site.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import { safeInternalPath } from '@/lib/url';
import { boundedRedirectPath, resolveRedirectPattern } from '@/lib/redirect-pattern';

export interface ResolvedRedirect {
    destination: string;
    statusCode: 301 | 302 | 307 | 308;
    permanent: boolean;
}

/** Normalises to a lowercase, leading-slash, no-trailing-slash path. */
export function normalisePath(pathname: string): string {
    const withSlash = pathname.startsWith('/') ? pathname : `/${pathname}`;
    let end = withSlash.length;
    while (end > 1 && withSlash[end - 1] === '/') end--;
    return withSlash.slice(0, end).toLowerCase();
}

// A single key for every miss, including arbitrary unknown URLs. Never cache
// a partial table: fall back to indexed lookup if the complete set is large.
const loadRules = cached(
    async () => {
        const rules = await listActiveRedirectRules(201);
        if (rules.length > 200 || JSON.stringify(rules).length > 128_000) return null;
        return rules;
    },
    ['active-redirect-rules-v1'],
    { tags: [CACHE_TAGS.redirects], revalidate: CACHE_TTL.medium },
);

/**
 * Resolves an admin-managed redirect for a path.
 *
 * Exact matches are tried first because they cover almost
 * every real rule. Regex rules are evaluated afterwards against a bounded set
 * so a bad pattern cannot turn this into an unbounded scan.
 */
export async function resolveRedirect(pathname: string): Promise<ResolvedRedirect | null> {
    if (!boundedRedirectPath(pathname)) return null;
    const source = normalisePath(pathname);
    if (!boundedRedirectPath(source) || !source || source === '/') return null;

    const rules = await loadRules();
    const exact = rules
        ? rules.find((rule) => !rule.isRegex && rule.source === source)
        : await findExactRedirect(source);

    if (exact) {
        const destination = boundedRedirectPath(exact.destination) ? safeInternalPath(exact.destination) : null;
        if (!destination) return null;
        return {
            destination,
            statusCode: exact.statusCode,
            permanent: exact.statusCode === 301 || exact.statusCode === 308,
        };
    }

    const regexRules = rules ?? await listRegexRedirects();

    for (const rule of regexRules) {
        if (rules && !rule.isRegex) continue;
        const destination = resolveRedirectPattern(rule.source, source, rule.destination);
        if (!destination) continue;
        return {
            destination,
            statusCode: rule.statusCode,
            permanent: rule.statusCode === 301 || rule.statusCode === 308,
        };
    }

    return null;
}

/**
 * Fire-and-forget hit counter. Never awaited by the request path so a slow
 * write cannot delay the redirect response.
 */
export function recordRedirectHit(pathname: string): void {
    if (!boundedRedirectPath(pathname)) return;
    const source = normalisePath(pathname);
    if (!boundedRedirectPath(source)) return;
    void incrementRedirectHitBySource(source).catch(() => {
        /* metrics only */
    });
}
