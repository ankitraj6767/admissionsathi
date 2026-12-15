import 'server-only';
import { unstable_cache } from 'next/cache';
import { after } from 'next/server';
import { createHash } from 'node:crypto';
import { markReadFailure, UncacheableRead, withHealthyReads } from './db-read-context';

/**
 * Cache tags used with `revalidateTag()` after mutations.
 * Keep them coarse enough to be easy to invalidate, specific enough to avoid
 * flushing the whole site on a small edit.
 */
export const CACHE_TAGS = {
    navigation: 'navigation',
    redirects: 'redirects',
    homepage: 'homepage',
    settings: 'settings',
    courses: 'courses',
    course: (slug: string) => `course:${slug}`,
    courseCategories: 'course-categories',
    colleges: 'colleges',
    college: (slug: string) => `college:${slug}`,
    exams: 'exams',
    exam: (slug: string) => `exam:${slug}`,
    predictors: 'predictors',
    predictor: (slug: string) => `predictor:${slug}`,
    articles: 'articles',
    article: (slug: string) => `article:${slug}`,
    news: 'news',
    trending: 'trending',
    scholarships: 'scholarships',
    loanProviders: 'loan-providers',
    counsellors: 'counsellors',
    resources: 'resources',
    geo: 'geo',
    reviews: 'reviews',
    pages: 'pages',
    page: (slug: string) => `page:${slug}`,
    faqs: 'faqs',
    /**
     * Admin counters (sidebar badges, dashboard tiles, listing status chips).
     * Deliberately coarse and paired with a short TTL: these are ambient numbers
     * shown next to the real data, not values an editor acts on to the second.
     */
    adminCounts: 'admin-counts',
} as const;

export const CACHE_TTL = {
    short: 60,
    medium: 300,
    examDetail: 900,
    long: 1800,
    day: 86_400,
} as const;

/** A full ISO-8601 UTC timestamp, which is how `JSON.stringify` writes a `Date`. */
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?Z$/;

/**
 * Restores `Date` instances that the data cache flattened into strings.
 *
 * `unstable_cache` persists values as `JSON.stringify(result)`, so a cached
 * document reads back with every `Date` as a string while its TypeScript type
 * still says `Date` — the kind of mismatch that surfaces as
 * `value.getTime is not a function` in a component far from the cache call.
 *
 * Prefer caching a plain derived shape where you can. This exists for the
 * payloads where that is not practical: a college or course detail is a document
 * plus four related result sets, and mapping all of it by hand would be both
 * verbose and easy to let drift from the models.
 *
 * Only strings that are exactly a full ISO UTC timestamp are converted, so a
 * date-like fragment inside prose or a slug is left alone.
 */
export function reviveDates<T>(value: T): T {
    if (typeof value === 'string') {
        return (value.length >= 20 && value.length <= 27 && value[10] === 'T' && ISO_TIMESTAMP.test(value)
            ? new Date(value) : value) as T;
    }
    // Cache values are read-only JSON. Copy only paths containing a timestamp,
    // leaving large lists and rich content without dates untouched.
    if (Array.isArray(value)) {
        let out: unknown[] | undefined;
        for (let i = 0; i < value.length; i++) {
            const item: unknown = value[i];
            const revived = reviveDates(item);
            if (item !== revived) {
                out ??= value.slice();
                out[i] = revived;
            }
        }
        return (out ?? value) as T;
    }
    if (value && typeof value === 'object') {
        const record = value as Record<string, unknown>;
        let out: Record<string, unknown> | undefined;
        for (const key in record) {
            if (!Object.hasOwn(record, key)) continue;
            const item = record[key];
            const revived = reviveDates(item);
            if (item !== revived) {
                out ??= { ...record };
                out[key] = revived;
            }
        }
        return (out ?? value) as T;
    }
    return value;
}

/**
 * Wraps a server-side data loader with the Next.js data cache.
 * Only use for public, non-personalised reads.
 */
export function cached<TArgs extends unknown[], TResult>(
    fn: (...args: TArgs) => Promise<TResult>,
    keyParts: string[],
    options: { tags: string[]; revalidate?: number } = { tags: [] },
) {
    // Include the original loader's source: the wrapper below has identical source
    // for every loader. Version the namespace to discard old cached outage values.
    const sourceKey = createHash('sha256').update(fn.toString()).digest('hex');
    const databaseKey = createHash('sha256')
        .update(process.env.MONGODB_URI ?? '')
        .update('\0')
        .update(process.env.MONGODB_DB_NAME ?? '')
        .digest('hex');
    // A timed unstable_cache read would opt every static parent into ISR.
    // Share successful reads only within this build worker, never across builds.
    if (process.env.NEXT_PHASE === 'phase-production-build' && process.env.MONGODB_URI) {
        const builds = new Map<string, Promise<TResult>>();
        return (...args: TArgs): Promise<TResult> => {
            const key = JSON.stringify(args);
            let result = builds.get(key);
            if (!result) {
                result = withHealthyReads(() => fn(...args));
                builds.set(key, result);
            }
            return result;
        };
    }
    const pending = new Map<string, Promise<TResult>>();
    const load = unstable_cache(async (...args: TArgs): Promise<TResult> => {
        const key = JSON.stringify(args);
        const existing = pending.get(key);
        if (existing) return existing;

        const promise = withHealthyReads(() => fn(...args));
        pending.set(key, promise);
        try {
            return await promise;
        } finally {
            pending.delete(key);
        }
    }, ['healthy-reads-v1', databaseKey, ...keyParts, sourceKey], {
        tags: options.tags,
        revalidate: options.revalidate ?? CACHE_TTL.medium,
    });

    return async (...args: TArgs): Promise<TResult> => {
        try {
            const result = await load(...args);
            // A stale hit can return while the loader still has a Mongo checkout
            // in flight. Register that same work with the request lifetime. Next
            // owns the cache write and error handling, so never retry it here.
            if (pending.size) {
                const refresh = pending.get(JSON.stringify(args));
                if (refresh) after(Promise.allSettled([refresh]).then(() => undefined));
            }
            return result;
        } catch (error) {
            if (!(error instanceof UncacheableRead)) throw error;
            markReadFailure();
            // A failed lookup is not evidence that a detail page does not exist.
            // Let the retryable error boundary handle it instead of returning 404.
            const fallback = error.getFallback();
            if (fallback === null) throw error;
            // Next retains an existing good value when revalidation rejects. On a
            // cold miss, keep the page usable without persisting its empty fallback.
            return fallback as TResult;
        }
    };
}

/**
 * Cache the public first page and optionally one entry per catalog record. Deep pages, custom sort
 * and ad-hoc filters still use the original loader, but do not create a
 * durable key for every query string. Each caller explicitly names inert
 * filters that its repository ignores (e.g. an empty checkbox array).
 */
export function cachePublicFirstPage<TFilters extends { page?: number; pageSize?: number; sort?: string }, TResult>(
    load: (filters: TFilters) => Promise<TResult>,
    key: string,
    options: {
        tags: string[];
        revalidate: number;
        firstPage: NoInfer<TFilters>;
        defaultSort?: string;
        emptyFilters?: readonly (keyof NoInfer<TFilters>)[];
        // Only IDs resolved from catalog records, never raw query parameters.
        singleIdFilters?: readonly (keyof NoInfer<TFilters>)[];
    },
): (filters: TFilters) => Promise<TResult> {
    const emptyFilters = new Set<PropertyKey>(options.emptyFilters);
    const singleIds = new Set<PropertyKey>(options.singleIdFilters);
    const defaultFilters = options.firstPage;
    const loadFirstPage = cached(() => load(defaultFilters), [key], options);
    const loadDirectory = singleIds.size ? cached(
        (field: string, id: string) => load({ ...defaultFilters, [field]: id }),
        [key, 'directory-v1'],
        options,
    ) : undefined;

    return (filters) => {
        if (filters.pageSize !== defaultFilters.pageSize) return load(filters);
        const entries: [string, unknown][] = Object.entries(filters);
        let directory: [string, string] | undefined;
        const isFirstPage = entries.every(([name, value]) => {
            if (value === undefined) return true;
            if (name === 'page') return value === 1;
            if (name === 'pageSize') return value === defaultFilters.pageSize;
            if (name === 'sort') return value === options.defaultSort;
            if (singleIds.has(name)) {
                if (directory || typeof value !== 'string' || !/^[a-f0-9]{24}$/.test(value)) return false;
                directory = [name, value];
                return true;
            }
            return emptyFilters.has(name) && (value === false || (Array.isArray(value) && value.length === 0));
        });
        if (!isFirstPage) return load(filters);
        return directory && loadDirectory ? loadDirectory(...directory) : loadFirstPage();
    };
}
