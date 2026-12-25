import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import { SEARCH_ENTITY_TYPES } from '@/config/constants';

/** Reviewed examples, not popular searches and never populated by visitors. */
export const SEARCH_EXAMPLES = ['IIT Delhi', 'IIM Bangalore', 'JEE Main', 'NEET UG', 'CUET', 'B.Tech', 'MBA', 'B.Pharm'] as const;
const OTHER_TOPICS = ['College', 'Colleges', 'Course', 'Courses', 'Exams', 'Scholarships', 'Delhi', 'MBBS', 'BBA', 'BCA', 'B.Sc', 'B.Com', 'Architecture'] as const;
const SAFE_TOPICS = [...SEARCH_EXAMPLES, ...OTHER_TOPICS];
export const OTHER_SEARCH_TOPIC = 'Other search';
export const NORMALIZED_SAFE_SEARCH_TOPICS = SAFE_TOPICS.map(term => term.toLowerCase());

export function publicSearchTopic(value: unknown): string | null {
    if (typeof value !== 'string' || value.length > 80) return null;
    const normalized = value.trim().toLowerCase().replace(/\s+/g, ' ');
    return SAFE_TOPICS.find(term => term.toLowerCase() === normalized) ?? null;
}

/** Exact allowlist; arbitrary names, IDs, free text, and historical queries
 * become a single neutral bucket instead of being guessed safe by regex. */
export function searchAnalyticsTopic(value: unknown): string {
    return publicSearchTopic(value) ?? OTHER_SEARCH_TOPIC;
}

export function isSearchAnalyticsEvent(name: string): boolean {
    return name === ANALYTICS_EVENTS.search || name === ANALYTICS_EVENTS.searchZeroResults || name === ANALYTICS_EVENTS.searchResultClick;
}

export function safeSearchAnalyticsProperties(name: string, props: Record<string, unknown> | undefined): Record<string, string | number> {
    const term = searchAnalyticsTopic(props?.term);
    if (name === ANALYTICS_EVENTS.searchResultClick) {
        const type = SEARCH_ENTITY_TYPES.find(candidate => candidate === props?.type);
        return { term, ...(type ? { type } : {}) };
    }
    const results = props?.results;
    const validCount = typeof results === 'number' && Number.isInteger(results) && results >= 0 && results <= 160;
    return { term, ...(validCount ? { results } : {}), ...(props?.scope === 'autocomplete' ? { scope: 'autocomplete' } : {}) };
}

/** No query strings, fragments, or arbitrary absolute URLs in analytics paths. */
export function safeAnalyticsPath(value: unknown): string | undefined {
    if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return undefined;
    return value.split(/[?#]/, 1)[0].slice(0, 400);
}

/** Only a referrer's origin is useful for attribution; search strings and URL
 * paths may contain tokens or student details. */
export function safeAnalyticsReferrer(value: unknown): string | undefined {
    if (typeof value !== 'string' || !value) return undefined;
    try {
        const url = new URL(value);
        return url.protocol === 'https:' || url.protocol === 'http:' ? url.origin : undefined;
    } catch { return undefined; }
}
