import { SEARCH_ENTITY_TYPES, type SearchEntityType } from '@/config/constants';
import { safeInternalPath } from '@/lib/url';
import type { SearchGroup, SearchHit } from '@/services/search.service';

export const SEARCH_SCOPES = [
    { type: 'college', label: 'Colleges', singular: 'College', directory: '/colleges', query: true, icon: 'Building2' },
    { type: 'course', label: 'Courses', singular: 'Course', directory: '/courses', query: true, icon: 'GraduationCap' },
    { type: 'exam', label: 'Exams', singular: 'Exam', directory: '/exams', query: true, icon: 'CalendarDays' },
    { type: 'scholarship', label: 'Scholarships', singular: 'Scholarship', directory: '/scholarships', query: true, icon: 'Award' },
    { type: 'predictor', label: 'Predictors', singular: 'Predictor', directory: '/predictors', query: false, icon: 'Target' },
    { type: 'article', label: 'Articles', singular: 'Article', directory: '/articles', query: true, icon: 'BookOpen' },
    { type: 'city', label: 'Cities', singular: 'City directory', directory: '/colleges/city', query: false, icon: 'MapPin' },
    { type: 'state', label: 'States', singular: 'State directory', directory: '/colleges/state', query: false, icon: 'Map' },
] as const satisfies readonly { type: SearchEntityType; label: string; singular: string; directory: string; query: boolean; icon: string }[];

export function parseSearchScope(value: unknown): SearchEntityType | undefined {
    return typeof value === 'string' ? SEARCH_ENTITY_TYPES.find((type) => type === value) : undefined;
}
export function searchScopeInfo(type?: SearchEntityType) {
    return SEARCH_SCOPES.find((scope) => scope.type === type);
}
export function searchTerm(value: unknown): string {
    return typeof value === 'string' ? value.trim().slice(0, 80) : '';
}
/** Carry only user-visible q and valid type, never arbitrary query parameters. */
export function searchResultsHref(term: string, scope?: SearchEntityType): string {
    const params = new URLSearchParams();
    const clean = searchTerm(term);
    if (clean) params.set('q', clean);
    if (scope && parseSearchScope(scope)) params.set('type', scope);
    return params.size ? '/search?' + params.toString() : '/search';
}
export function searchDirectoryHref(type: SearchEntityType, term: string): string {
    const info = searchScopeInfo(type);
    if (!info) return '/colleges';
    return info.query && term.length >= 2 ? info.directory + '?q=' + encodeURIComponent(searchTerm(term)) : info.directory;
}

/** Search results are public internal destinations, not arbitrary external URLs. */
export function publicSearchResultHref(value: unknown): string | null {
    const safe = safeInternalPath(value);
    if (!safe) return null;
    try {
        const origin = 'https://search.invalid';
        const url = new URL(safe, origin);
        if (/%(?:25|3f|23)/i.test(url.pathname)) return null;
        const privatePath = /^\/(?:api|admin|dashboard|account|newsletter|403|auth|login|signup|logout|forgot-password|reset-password|verify-email|resource-access|filtered)(?:\/|$)/i;
        let decoded = url.pathname;
        // Check canonical paths after repeated decoding, including encoded
        // private prefixes, traversal segments and separators.
        for (let depth = 0; depth < 4; depth++) {
            const canonical = new URL(decoded, origin);
            if (canonical.origin !== origin || privatePath.test(canonical.pathname)
                || decoded.startsWith('//') || /[\\\u0000-\u001f\u007f]/.test(decoded)) return null;
            const next = decodeURIComponent(decoded);
            if (next === decoded) break;
            decoded = next;
        }
        if (url.origin !== origin || privatePath.test(new URL(decoded, origin).pathname) || /%(?:25|2f|5c|3f|23)/i.test(decoded)) return null;
        return (url.pathname.replace(/\/+$/, '') || '/') + url.search + url.hash;
    } catch { return null; }
}
export function comparisonResultSlug(hit: SearchHit): string | null {
    if (hit.type !== 'college' || hit.promoted) return null;
    const href = publicSearchResultHref(hit.url);
    const slug = href ? /^\/colleges\/([a-z0-9][a-z0-9-]{0,139})\/?$/.exec(href)?.[1] : null;
    return slug && !['city','state','course','exam','category'].includes(slug) ? slug : null;
}
export function comparisonResultHref(hit: SearchHit): string | null {
    const slug = comparisonResultSlug(hit);
    return slug ? '/compare-colleges?colleges=' + encodeURIComponent(slug) : null;
}
function recordedText(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const text = value.trim();
    return text && !/^(?:[-–—]|n\/?a|unknown|null|undefined|not recorded|not reported)$/i.test(text) ? text : null;
}
export interface ResultField { label: string; value: string | null; }
export function searchResultFields(hit: SearchHit): ResultField[] {
    const sublabel = recordedText(hit.sublabel);
    const meta = recordedText(hit.meta);
    if (hit.promoted) return [];
    switch (hit.type) {
        case 'college': return [{ label: 'Location', value: sublabel }, { label: 'Ownership', value: meta }];
        case 'course': return [{ label: 'Stream', value: sublabel }, { label: 'Level', value: meta }];
        case 'exam': return [{ label: 'Category', value: sublabel }, { label: 'Exam year', value: meta }];
        case 'scholarship': return [{ label: 'Provider', value: sublabel }, { label: 'Listed benefit or date', value: meta }];
        case 'article': return [{ label: 'Category', value: sublabel }];
        case 'city': return [{ label: 'State', value: sublabel }];
        case 'predictor': return [{ label: 'Description', value: sublabel }];
        case 'state': return [];
    }
}
export function visibleSearchGroups(groups: readonly SearchGroup[], scope?: SearchEntityType): SearchGroup[] {
    const ordinary = new Map<SearchEntityType, SearchHit[]>();
    const promotions: SearchHit[] = [];
    const catalogueUrls = new Set<string>();
    const promotionUrls = new Set<string>();
    if (!Array.isArray(groups)) return [];
    for (const group of groups) {
        if (!group || !Array.isArray(group.hits)) continue;
        for (const hit of group.hits) {
            if (!hit || !parseSearchScope(hit.type) || (scope && hit.type !== scope) || !recordedText(hit.label)) continue;
            const href = publicSearchResultHref(hit.url);
            if (!href) continue;
            const safeHit = { ...hit, url: href };
            if (hit.promoted) {
                if (!promotionUrls.has(href)) { promotionUrls.add(href); promotions.push(safeHit); }
                continue;
            }
            if (catalogueUrls.has(href)) continue;
            catalogueUrls.add(href);
            const hits = ordinary.get(hit.type) ?? [];
            hits.push(safeHit);
            ordinary.set(hit.type, hits);
        }
    }
    // A genuine published hit must not lose its recorded metadata just
    // because an editorial rule suggested the same destination.
    const distinctSuggestions = promotions.filter((hit) => !catalogueUrls.has(hit.url));
    return [
        ...(distinctSuggestions.length ? [{ type: distinctSuggestions[0].type, label: 'Suggested', hits: distinctSuggestions }] : []),
        ...Array.from(ordinary, ([type, hits]) => ({ type, label: searchScopeInfo(type)!.label, hits })),
    ];
}
export function scopedSearchExamples(examples: readonly string[], scope?: SearchEntityType): string[] {
    if (!scope) return [...examples];
    const allowed: Partial<Record<SearchEntityType, readonly string[]>> = {
        college: ['IIT Delhi', 'IIM Bangalore'], course: ['B.Tech', 'MBA', 'B.Pharm'], exam: ['JEE Main', 'NEET UG', 'CUET'],
    };
    return examples.filter((example) => allowed[scope]?.includes(example));
}
