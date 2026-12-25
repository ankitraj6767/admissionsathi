import { SEARCH_ENTITY_TYPES, type SearchEntityType } from '@/config/constants';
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
    if (term) params.set('q', searchTerm(term));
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
    if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')
        || /[\\\u0000-\u001f\u007f]/.test(value) || /%5c|%0[0-9a-f]|%1[0-9a-f]/i.test(value)) return null;
    try {
        const origin = 'https://search.invalid';
        const url = new URL(value, origin);
        const decoded = decodeURIComponent(url.pathname);
        return url.origin === origin && !/^\/(?:api|admin)(?:\/|$)/i.test(decoded)
            && !/[\\\u0000-\u001f\u007f]/.test(decoded)
            ? url.pathname + url.search + url.hash : null;
    } catch { return null; }
}
export function comparisonResultHref(hit: SearchHit): string | null {
    if (hit.type !== 'college') return null;
    const href = publicSearchResultHref(hit.url);
    const slug = href ? /^\/colleges\/([a-z0-9][a-z0-9-]{0,139})\/?$/.exec(href)?.[1] : null;
    return slug && !['city','state','course','exam','category'].includes(slug)
        ? '/compare-colleges?colleges=' + encodeURIComponent(slug) : null;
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
    return groups.flatMap((group) => {
        const hits = group.hits.flatMap((hit) => {
            const href = publicSearchResultHref(hit.url);
            return href && parseSearchScope(hit.type) && (!scope || hit.type === scope) && recordedText(hit.label) ? [{ ...hit, url: href }] : [];
        });
        return hits.length ? [{ ...group, hits }] : [];
    });
}
export function scopedSearchExamples(examples: readonly string[], scope?: SearchEntityType): string[] {
    if (!scope) return [...examples];
    const allowed: Partial<Record<SearchEntityType, readonly string[]>> = {
        college: ['IIT Delhi', 'IIM Bangalore'], course: ['B.Tech', 'MBA', 'B.Pharm'], exam: ['JEE Main', 'NEET UG', 'CUET'],
    };
    return examples.filter((example) => allowed[scope]?.includes(example));
}
