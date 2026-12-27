import { safeInternalPath } from '@/lib/url';

const FALLBACK = '/account';
const BASE = 'https://login-return.invalid';
const MAX_RETURN_LENGTH = 2048;
const PUBLIC_SLUG = /^[a-z0-9][a-z0-9-]{0,139}$/;
const ADMIN_RECORD = /^[a-f0-9]{24}$/i;

const DASHBOARD_PATHS = new Set([
    '/dashboard', '/dashboard/saved', '/dashboard/application-readiness',
    '/dashboard/bookings', '/dashboard/predictions', '/dashboard/loans',
    '/dashboard/notifications', '/dashboard/profile', '/dashboard/comparison-shares',
]);

// Actual reviewed generic admin page routes. Authorization still runs at the
// destination; a login return is navigation, never a permission grant.
const ADMIN_RESOURCES = new Set([
    'colleges','courses','course-categories','specializations','exams','exam-dates',
    'predictors','loan-providers','loan-products','scholarships','counsellors',
    'articles','news','resources','faqs','states','cities','rankings','users',
    'redirects','email-templates','whatsapp-templates','forms','pages',
    'contact-submissions','reviews','counselling','leads',
]);
const ADMIN_PATHS = new Set([
    '/admin','/admin/ai','/admin/media','/admin/media/references',
    '/admin/integrations','/admin/integrations/readiness','/admin/audit-logs',
    '/admin/audit-logs/editorial','/admin/navigation','/admin/notifications',
    '/admin/seo','/admin/analytics','/admin/homepage','/admin/settings',
    '/admin/cutoff-datasets','/admin/catalogue-quality','/admin/catalogue-quality/coverage',
    '/admin/catalogue-quality/inventory','/admin/catalogue-quality/imports','/admin/catalogue-quality/ugc-intake','/admin/catalogue-quality/evidence-requests',
    '/admin/catalogue-quality/freshness','/admin/roles','/admin/follow-ups',
    '/admin/programmes','/admin/programmes/coverage','/admin/programmes/coverage/nmc-pg','/admin/search','/admin/exams/source-review',
]);

function knownAdminPath(path: string): boolean {
    if (ADMIN_PATHS.has(path)) return true;
    const parts = path.split('/');
    if (parts[1] !== 'admin') return false;
    const resource = parts[2];
    if (ADMIN_RESOURCES.has(resource)) {
        return parts.length === 3 || parts.length === 4 && (parts[3] === 'new' || ADMIN_RECORD.test(parts[3]));
    }
    return resource === 'programmes' && parts.length === 4 && ADMIN_RECORD.test(parts[3]);
}

function oneParam(params: URLSearchParams, key: string): string | null {
    const values = params.getAll(key);
    return values.length === 1 ? values[0] : null;
}
function boundedPage(params: URLSearchParams, key: string): string | undefined {
    const value = oneParam(params,key);
    if (!value || !/^\d{1,3}$/.test(value)) return undefined;
    const page = Number(value);
    return page >= 1 && page <= 200 ? String(page) : undefined;
}
function selectedSlugs(params: URLSearchParams): string[] | null {
    if (params.has('colleges') && params.has('slugs')) return null;
    const raw = params.getAll(params.has('colleges') ? 'colleges' : 'slugs');
    const slugs = raw.flatMap(value => value.split(','));
    return slugs.length >= 1 && slugs.length <= 4 && slugs.every(slug => PUBLIC_SLUG.test(slug)) && new Set(slugs).size === slugs.length ? slugs : null;
}

/** Only intended in-app navigation; reject any encoded path, traversal, other
 * scheme/host, arbitrary resource/action/capability route or nested callback.
 * Rebuild known bounded query keys instead of carrying raw login query text. */
export function safeLoginReturn(value: unknown): string {
    if (typeof value !== 'string' || value.length > MAX_RETURN_LENGTH) return FALLBACK;
    const safe = safeInternalPath(value);
    if (!safe) return FALLBACK;
    const rawPath = safe.split(/[?#]/,1)[0];
    if (!/^\/(?:[a-zA-Z0-9-]+(?:\/[a-zA-Z0-9-]+)*\/?)?$/.test(rawPath)) return FALLBACK;
    const parsed = new URL(safe,BASE);
    if (parsed.pathname !== rawPath) return FALLBACK;
    const path = rawPath.length > 1 ? rawPath.replace(/\/$/,'') : rawPath;
    const params = parsed.searchParams;
    const clean = new URLSearchParams();

    if (path === '/' || path === FALLBACK || path === '/education-loans/calculator'
        || /^\/resource-access\/[a-z0-9][a-z0-9-]{1,139}$/.test(path)) return path;
    if (path === '/compare-colleges') {
        // Never resume a bearer share URL from a login redirect or callback cookie.
        const slugs = selectedSlugs(params);
        return slugs ? path + '?colleges=' + slugs.join(',') : path;
    }
    if (knownAdminPath(path)) {
        const page = boundedPage(params,'page');
        if (page && page !== '1') clean.set('page',page);
    } else if (DASHBOARD_PATHS.has(path)) {
        const paging = path === '/dashboard/loans' ? ['scenarios','enquiries']
            : ['/dashboard/saved','/dashboard/application-readiness','/dashboard/notifications','/dashboard/comparison-shares'].includes(path) ? ['page'] : [];
        if (path === '/dashboard/notifications' && oneParam(params,'view') === 'unread') clean.set('view','unread');
        for (const key of paging) {
            const page = boundedPage(params,key);
            if (page && page !== '1') clean.set(key,page);
        }
        if (path === '/dashboard/profile' && ['#notification-preferences','#privacy-data','#mailbox-verification-heading'].includes(parsed.hash)) return path + parsed.hash;
        if (path === '/dashboard/loans' && ['#loan-scenarios','#loan-enquiries'].includes(parsed.hash)) {
            return path + (clean.size ? '?' + clean.toString() : '') + parsed.hash;
        }
    } else return FALLBACK;

    return path + (clean.size ? '?' + clean.toString() : '');
}

/** Auth.js calls this only for its post-auth/sign-out callback URL and stored
 * callback cookie. Provider authorization redirects are separate. Accept an
 * absolute input only if it is the exact trusted Auth.js base origin, then
 * reapply the same relative route allowlist. Never trust a provided Host here. */
export function safeAuthCallbackRedirect(url: string, baseUrl: string): string {
    let origin: string;
    try {
        const base = new URL(baseUrl);
        if (!['http:','https:'].includes(base.protocol) || base.username || base.password
            || base.pathname !== '/' || base.search || base.hash) return FALLBACK;
        origin = base.origin;
    } catch { return FALLBACK; }
    const target = typeof url === 'string' && url === origin ? '/'
        : typeof url === 'string' && url.startsWith(origin + '/') ? url.slice(origin.length)
        : url;
    return origin + safeLoginReturn(target);
}
