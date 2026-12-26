import { existsSync, readFileSync } from 'node:fs';
import { directoryKeys, viewRules } from './src/config/directory-views';
import type { NextConfig } from 'next';

const isProd = process.env.NODE_ENV === 'production';

/**
 * Content Security Policy.
 * `unsafe-inline` for styles is required by Next.js streaming style injection.
 * Scripts allow `unsafe-inline` only in development (React refresh + devtools).
 */
const csp = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isProd ? '' : " 'unsafe-eval'"} https://www.googletagmanager.com https://www.google-analytics.com https://connect.facebook.net`,
    "style-src 'self' 'unsafe-inline'",
    // `i.ytimg.com` and `i.vimeocdn.com` serve the poster frames for gallery
    // videos; without them every video tile renders as a broken image.
    "img-src 'self' data: blob: https://res.cloudinary.com https://images.unsplash.com https://i.ytimg.com https://i.vimeocdn.com https://www.google-analytics.com https://www.googletagmanager.com",
    "font-src 'self' data:",
    "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com https://api.cloudinary.com https://api.openai.com",
    // Gallery videos embed from the privacy-preserving YouTube host and Vimeo's
    // player. Both are required in addition to youtube.com for legacy embeds.
    "frame-src 'self' https://www.google.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com",
    // Direct .mp4/.webm gallery items play through a native <video> element.
    "media-src 'self' blob: https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
].join('; ');

const securityHeaders = [
    { key: 'Content-Security-Policy', value: csp },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'X-DNS-Prefetch-Control', value: 'on' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
    { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
];

// Only public documents whose server output is independent of the viewer.
// Never match dashboard, admin, search, account, actions or private APIs.
// Keep browser no-store and Next's Vary headers. Only Vercel gets a TTL.
// Match only published, viewer-independent routes. The CDN keys each
// query string separately. Searches, pagination, sorted lists and live
// counsellor calendars still go to the origin.
const excludeFromDocumentCache = [
    ...['rsc', 'next-action', 'next-router-prefetch', 'next-router-segment-prefetch',
        'next-router-state-tree', 'authorization'].map((key) => ({ type: 'header' as const, key })),
    ...['q', 'page', 'sort', 'counsellor', '_rsc'].map((key) => ({ type: 'query' as const, key })),
    { type: 'header' as const, key: 'cookie', value: '.*(?:authjs\\.session-token|__prerender_bypass).*' },
];

function publicDocument(source: string, seconds: number, tags: string[], additionalQueryKeys:string[]=[]) {
    return {
        source,
        missing: [...excludeFromDocumentCache,...additionalQueryKeys.map(key=>({type:'query' as const,key}))],
        headers: [
            { key: 'Vercel-CDN-Cache-Control', value: 'public, max-age=' + seconds },
            { key: 'Vercel-Cache-Tag', value: ['settings', 'navigation', 'geo', ...tags]
                .map((tag) => 'as-public-' + tag).join(',') },
        ],
    };
}

const hour = 3600;
const catalog = ['colleges', 'courses', 'exams', 'course-categories', 'reviews', 'articles'];
const publicDocuments = [
    publicDocument('/', hour, [...catalog, 'homepage', 'news', 'predictors', 'scholarships', 'counsellors', 'faqs']),
    publicDocument('/:directory(colleges|courses)', 6 * hour, catalog),
    publicDocument('/:directory(colleges|courses)/:slug([a-z0-9-]+)', 12 * hour, catalog),
    publicDocument('/colleges/:group(state|city|exam|course)/:name([a-z0-9-]+)', 12 * hour, catalog),
    publicDocument('/colleges/:slug([a-z0-9-]+)/:tab(admissions|courses|cutoff|facilities|fees|gallery|placements|scholarships)',
        12 * hour, [...catalog, 'predictors', 'scholarships']),
    publicDocument('/colleges/:slug([a-z0-9-]+)/reviews', hour, catalog),
    publicDocument('/courses/:group(category|level)/:name([a-z0-9-]+)', 12 * hour, catalog),
    publicDocument('/courses/:slug([a-z0-9-]+)/:tab(admission|career|fees|specializations|syllabus)', 12 * hour, catalog),
    publicDocument('/exams', hour, catalog),
    publicDocument('/exams/:slug([a-z0-9-]+)', 3 * hour, [...catalog, 'resources', 'news']),
    publicDocument('/exams/:slug([a-z0-9-]+)/:section([a-z0-9-]+)', 3 * hour, [...catalog, 'resources', 'news']),
    publicDocument('/articles', 2 * hour, ['articles'], ['category','tag']),
    publicDocument('/articles/:slug([a-z0-9-]+)', 6 * hour, ['articles']),
    publicDocument('/news', 900, ['news'], ['category']),
    publicDocument('/news/:slug([a-z0-9-]+)', 900, ['news']),
    publicDocument('/book-counselling', hour, ['counsellors', 'courses']),
    publicDocument('/:page(counselling|career-counselling|college-counselling|course-counselling|counsellors)',
        hour, ['counsellors', 'courses', 'colleges', 'faqs']),
];

// Keep default directories static, including visits with tracking parameters.
// Any filter understood by the listings must go to the live renderer. Each
// key is an independent match (OR), with the original URL and query retained.
const collegeKeys = ['q', 'state', 'city', 'course', 'category', 'exam', 'ownership', 'approval',
    'accreditation', 'ranking', 'feeMax', 'mode', 'rating', 'hostel', 'placement', 'sort', 'page'];
function filtered(source: string, keys: string[], destination = '/filtered' + source) {
    return keys.map(key => ({ source, has: [{ type: 'query' as const, key }], destination }));
}

const examKeys = ['q', 'category', 'level', 'mode', 'year', 'sort', 'page'];
const scholarshipKeys = ['q', 'provider', 'level', 'category', 'course', 'benefit', 'state', 'deadline', 'deadlineFrom', 'deadlineTo', 'sort', 'page'];

const nextConfig: NextConfig = {
    reactStrictMode: true,
    poweredByHeader: false,
    compress: true,
    serverExternalPackages: ['mongoose', 'bcryptjs', 'cloudinary'],
    experimental: {
        optimizePackageImports: ['lucide-react', 'recharts'],
        // Avoid overwhelming the shared MongoDB connection pool during prerendering.
        staticGenerationMaxConcurrency: 2,
        /*
         * Public data is cached on the server. Do not retain a dynamic outage
         * screen for five minutes in the browser after MongoDB has recovered.
         * Keep full prefetches briefly so navigation on intent stays immediate.
         */
        staleTimes: {
            dynamic: 0,
            static: 30,
        },
        // Keep regular loading-boundary prefetch, but don't render full pages
        // simply because a pointer crossed a link.
        dynamicOnHover: false,
    },
    images: {
        formats: ['image/avif', 'image/webp'],
        remotePatterns: [
            { protocol: 'https', hostname: 'res.cloudinary.com' },
            { protocol: 'https', hostname: 'images.unsplash.com' },
            { protocol: 'https', hostname: '*.s3.amazonaws.com' },
        ],
        deviceSizes: [360, 390, 430, 640, 768, 1024, 1280, 1440, 1536, 1920],
    },
    typedRoutes: false,
    async rewrites() {
        return {
            beforeFiles: [
                {
                    source: '/api/auth/session',
                    // Match both secure and split Auth.js session cookies. A
                    // signed-in request must always reach the real session handler.
                    missing: [{ type: 'header', key: 'cookie', value: '.*authjs\\.session-token.*' }],
                    destination: '/guest-session.json',
                },
                // Route unsupported keys first so the snapshot conditions stay below Vercel's limit.
                ...filtered('/colleges', collegeKeys.filter(key => !directoryKeys.colleges.includes(key))),
                ...filtered('/articles', directoryKeys.articles),
                ...viewRules(isProd && existsSync('.directory-views.json')
                    ? JSON.parse(readFileSync('.directory-views.json', 'utf8')) : []),
                ...filtered('/colleges', directoryKeys.colleges),
                ...filtered('/colleges/:group(course|exam|state|city)/:slug', collegeKeys, '/filtered/colleges/:group/:slug'),
                ...filtered('/courses', directoryKeys.courses),
                ...filtered('/exams', examKeys),
                ...filtered('/exams/category/:slug', examKeys),
                ...filtered('/courses/level/:slug', directoryKeys.courses),
                ...filtered('/scholarships', scholarshipKeys),
                ...filtered('/scholarships/course/:slug', scholarshipKeys),
                ...filtered('/:section(resources|mock-tests|previous-year-papers|guides|ebooks|webinars)',
                    ['q', 'page', 'year', 'type', 'exam'], '/filtered/:section'),
                ...filtered('/book-counselling', ['counsellor']),
            ],
            afterFiles: [],
            fallback: [],
        };
    },
    async redirects() {
        return [
            // Resolve old bookmarks at the routing layer without a page render.
            {
                source: '/courses/:slug((?!category/|level/)[a-z0-9-]+)/colleges',
                destination: '/colleges/course/:slug',
                permanent: true,
            },
            {
                source: '/sitemaps/college-tabs.xml',
                destination: '/sitemaps/colleges.xml',
                permanent: true,
            },
        ];
    },
    async headers() {
        return [
            { source: '/(.*)', headers: securityHeaders },
            // Legacy local uploads may predate the current file-format guard.
            // Never let uploaded documents execute scripts with the site's origin.
            {
                source: '/uploads/:path*',
                headers: [
                    { key: 'Content-Security-Policy', value: "default-src 'none'; sandbox; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'" },
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                ],
            },
            ...publicDocuments,
            {
                // Resource access flags may be changed by an editor. Do not
                // cache the full material body on public detail routes.
                source: '/:resource(resources|guides|mock-tests|ebooks|webinars|previous-year-papers)/:slug([a-z0-9-]+)',
                headers: [{ key: 'Cache-Control', value: 'private, no-store' }, { key: 'Referrer-Policy', value: 'no-referrer' }],
            },
            {
                source: '/resource-access/:path*',
                headers: [
                    { key: 'Cache-Control', value: 'private, no-store' },
                    { key: 'Vercel-CDN-Cache-Control', value: 'private, no-store' },
                    { key: 'Referrer-Policy', value: 'no-referrer' },
                    { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
                ],
            },
            // Match or comparison preferences, including the optional tuition budget, are
            // URL-visible by student choice. Do not forward that URL to any
            // destination as a browser document referrer.
            ...['/college-match', '/filtered/college-match', '/compare-programmes'].map(source => ({
                source,
                headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
            })),
            {
                source: '/api/auth/session',
                headers: [{ key: 'Cache-Control', value: 'private, no-store' }],
            },
            ...['/favicon.ico', '/apple-touch-icon.png', '/apple-touch-icon-precomposed.png', '/brand/og-default.png']
                .map((source) => ({
                    source,
                    headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }],
                })),
            {
                source: '/brand/page-banners/:path*',
                headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
            },
        ];
    },
};

export default nextConfig;
