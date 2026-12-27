/** One sitemap entry, mirroring the fields Next.js `MetadataRoute.Sitemap` accepts. */
export interface SitemapEntry {
    url: string;
    lastModified?: Date;
    changeFrequency?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
    priority?: number;
}

/**
 * Sitemap shard ids.
 *
 * Each id is served as `/sitemaps/<shard>.xml` by
 * `src/app/sitemaps/[shard]/route.ts`, and `src/app/sitemap.xml/route.ts`
 * publishes the `<sitemapindex>` that links them. Splitting by entity keeps
 * every shard well under the 50,000-URL / 50 MB limit and lets crawlers
 * re-fetch only what changed.
 */
export const SITEMAP_SHARDS = [
    'static',
    'colleges',
    'courses',
    'exams',
    'predictors',
    'articles',
    'news',
    'resources',
    'scholarships',
    'finance',
    'counsellors',
    'locations',
    'taxonomy',
    'pages',
] as const;

export type SitemapShard = (typeof SITEMAP_SHARDS)[number];

/**
 * Public routes that are not derived from a database row.
 *
 * Excluded on purpose: authenticated areas (`/dashboard`, `/admin`), the
 * error pages (`/403`), and anything that only exists behind a query string.
 */
const STATIC_ROUTES: { path: string; priority: number; changeFrequency: SitemapEntry['changeFrequency'] }[] = [
    { path: '/', priority: 1, changeFrequency: 'daily' },
    { path: '/colleges', priority: 0.9, changeFrequency: 'daily' },
    { path: '/colleges/state', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/colleges/city', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/colleges/course', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/colleges/exam', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/courses', priority: 0.9, changeFrequency: 'daily' },
    { path: '/courses/category', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/courses/level', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/exams', priority: 0.9, changeFrequency: 'daily' },
    { path: '/exams/category', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/scholarships/course', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/counselling/state', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/predictors', priority: 0.9, changeFrequency: 'weekly' },
    { path: '/compare-colleges', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/admission-planner', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/college-match', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/josaa-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/josaa-iiit-gfti-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/josaa-nit-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/admission-calendar', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/education-cost-planner', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/education-funding', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/college-decision', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/official-exam-catalogue', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/official-exam-calendar', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/official-exam-resources', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/career-explorer', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/scholarship-finder', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/counselling-authorities', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/cat-minimum-percentile-criteria', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/jee-main-historical-rank-match', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/clat-pg-historical-ranks', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/clat-historical-ranks', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/neet-ug-score-evidence', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/neet-ug-mcc-historical-ranks', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/neet-ug-mcc-round2-historical-ranks', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/neet-pg-mcc-historical-ranks', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/du-cuet-historical-scores', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/official-distance-programme-prospectus', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/rank-evidence', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/official-institution-catalogue', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/official-medical-pg-programmes', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/official-technical-course-nomenclature', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/official-allied-health-degree-nomenclature', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/official-historical-degree-nomenclature', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/official-online-distance-programmes', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/institution-verification', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/neet-historical-ranks', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/maharashtra-cap-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/maharashtra-mba-cap-historical-cutoffs', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/maharashtra-health-historical-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/wbjee-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/institution-admission-notices', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/mba-admission-policies', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/law-admission-policies', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/medical-admission-routes', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/teacher-pharmacy-admission-routes', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/design-agriculture-admission-routes', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/telangana-eapcet-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/gujarat-acpc-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/gujarat-medical-historical-ranks', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/tnea-vocational-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/karnataka-pgcet-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/karnataka-kcet-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/kerala-keam-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/kerala-architecture-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/kerala-pharmacy-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/jenpas-ug-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/jeca-mca-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/wbjee-pharmacy-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/anm-gnm-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/jemscn-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/jelet-lateral-entry-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/tamil-nadu-mba-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/tamil-nadu-mca-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/tamil-nadu-mca-historical-marks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/maharashtra-ug-management-historical-merit', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/maharashtra-bca-historical-merit', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/maharashtra-ug-management-state-historical-merit', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/maharashtra-bca-state-historical-merit', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/kerala-ayush-allied-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/kerala-medical-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/kerala-pg-medical-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/kerala-pg-dental-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/kerala-llm-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/kerala-pg-nursing-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/odisha-ojee-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/bihar-ugeac-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/mp-dte-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/ap-eapcet-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/chhattisgarh-dte-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/punjab-ptu-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/haryana-hstes-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/himachal-hpcet-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/ipu-mba-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/ipu-btech-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/jac-delhi-cutoffs', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/nift-ug-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/nift-pg-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/uceed-bdes-historical-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/ccmt-gate-historical-scores', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/ccmn-jam-historical-results', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/iit-jam-historical-ranks', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/historical-admission-ranks', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/college-reviews', priority: 0.6, changeFrequency: 'daily' },
    { path: '/counselling', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/career-counselling', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/college-counselling', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/course-counselling', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/book-counselling', priority: 0.8, changeFrequency: 'monthly' },
    { path: '/counsellors', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/education-loans', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/education-loans/eligibility', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/education-loans/calculator', priority: 0.7, changeFrequency: 'monthly' },
    { path: '/education-loans/compare', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/scholarships', priority: 0.8, changeFrequency: 'weekly' },
    { path: '/resources', priority: 0.7, changeFrequency: 'daily' },
    { path: '/articles', priority: 0.8, changeFrequency: 'daily' },
    { path: '/news', priority: 0.8, changeFrequency: 'hourly' },
    { path: '/guides', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/previous-year-papers', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/mock-tests', priority: 0.7, changeFrequency: 'weekly' },
    { path: '/ebooks', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/webinars', priority: 0.6, changeFrequency: 'weekly' },
    { path: '/faqs', priority: 0.5, changeFrequency: 'monthly' },
    { path: '/ai-assistant', priority: 0.6, changeFrequency: 'monthly' },
];

export function getStaticSitemapEntries(): SitemapEntry[] {
    return STATIC_ROUTES.map((route) => ({
        url: route.path,
        changeFrequency: route.changeFrequency,
        priority: route.priority,
    }));
}
