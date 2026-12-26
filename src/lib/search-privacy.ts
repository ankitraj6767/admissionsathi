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

// Private routes (including personal local planners) never participate in
// browser analytics. Compare case-insensitively; reject encoded or ambiguous
// paths entirely rather than risk tracking a rewritten/decoded private route.
const PRIVATE_ANALYTICS_ROOTS = new Set([
    'admin', 'dashboard', 'account', 'auth', 'login', 'signup', 'register',
    'logout', 'sign-in', 'sign-out', 'forgot-password', 'reset-password',
    'verify-email', 'password-reset', '403', 'resource-access', 'newsletter',
    'compare', 'compare-colleges', 'share', 'shares', 'admission-planner',
    'college-decision', 'education-cost-planner', 'ai-assistant', 'api',
    'directory-view', 'profile', 'settings',
]);

/** Only unambiguous, public route paths; no query strings or fragments. */
export function safeAnalyticsPath(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const path = value.split(/[?#]/, 1)[0];
    if (!path || path.length > 400 || !/^\/(?:[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*\/?)?(?![\s\S])/.test(path)) return undefined;
    const [, root, section] = path.toLowerCase().split('/');
    if (root && PRIVATE_ANALYTICS_ROOTS.has(root)) return undefined;
    if (root === 'education-loans' && ['eligibility', 'calculator', 'compare'].includes(section ?? '')) return undefined;
    return path;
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
