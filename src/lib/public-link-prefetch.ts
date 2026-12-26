/**
 * Restrict speculative navigation to canonical, viewer-independent content.
 *
 * A small, bounded set of primary browse links can be prefetched when visible.
 * Larger catalogue/detail collections only opt in after actual intent. Next's
 * AUTO prefetch fetches immutable routes and loading shells, never requests a
 * complete dynamic render solely because a link was displayed.
 *
 * No query strings, capabilities, account/admin routes, non-canonical paths or
 * external destinations are eligible. Do not broaden this into a prefix match
 * for every public route: some routes use live or user-specific state.
 */
export type PublicPrefetchMode = 'viewport' | 'intent' | 'none';

const PRIMARY_PUBLIC_ROUTES = new Set([
    '/',
    '/colleges',
    '/courses',
    '/exams',
    '/predictors',
    '/scholarships',
    '/articles',
    '/news',
    '/admission-planner',
]);

// Explicitly reviewed dynamic route: AUTO warms its loading shell only.
const PUBLIC_INTENT_SHELLS = new Set(['/college-match']);

const slug = '[a-z0-9]+(?:-[a-z0-9]+)*';
const publicCataloguePaths = [
    new RegExp('^/(?:colleges|courses|exams|predictors|scholarships|articles|news)/' + slug + '$'),
    new RegExp('^/colleges/' + slug + '/(?:admissions|courses|cutoff|facilities|fees|gallery|placements|scholarships)$'),
    new RegExp('^/colleges/(?:course|exam|state|city)/' + slug + '$'),
    new RegExp('^/courses/' + slug + '/(?:admission|career|fees|specializations|syllabus)$'),
    new RegExp('^/courses/(?:category|level)/' + slug + '$'),
    new RegExp('^/exams/' + slug + '/(?:dates|eligibility|application|pattern|syllabus|admit-card|result|cutoff|counselling|papers)$'),
    new RegExp('^/exams/category/' + slug + '$'),
    new RegExp('^/scholarships/course/' + slug + '$'),
];

export function publicPrefetchMode(href: unknown): PublicPrefetchMode {
    if (typeof href !== 'string' || href.length > 240) return 'none';
    if (PRIMARY_PUBLIC_ROUTES.has(href)) return 'viewport';
    if (PUBLIC_INTENT_SHELLS.has(href)) return 'intent';
    // Reject fragments (including capability fragments), filters, aliases and
    // escapes before matching only the explicitly reviewed route grammar.
    if (!/^\/[a-z0-9/-]+$/.test(href)) return 'none';
    return publicCataloguePaths.some((pattern) => pattern.test(href)) ? 'intent' : 'none';
}
