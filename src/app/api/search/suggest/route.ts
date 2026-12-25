import { NextResponse, type NextRequest } from 'next/server';
import { globalSearch, logSearchQuery } from '@/services/search.service';
import { RATE_LIMITS, rateLimit } from '@/lib/rate-limit';
import { SEARCH_ENTITY_TYPES, type SearchEntityType } from '@/config/constants';
import { publicSearchTopic, searchAnalyticsTopic } from '@/lib/search-privacy';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SUGGESTION_TTL_MS = 20_000;
const MAX_RECENT_SUGGESTIONS = 128;
type Suggestions = Awaited<ReturnType<typeof globalSearch>>;
type RecentSuggestion = { expiresAt: number; result: Promise<Suggestions> };
const recentSuggestions = new Map<string, RecentSuggestion>();

/** Share recent and concurrent public lookups even when the request logs an individual search. */
function getSuggestions(term: string, types: SearchEntityType[] | undefined): Promise<Suggestions> {
    const key = JSON.stringify([term.toLowerCase(), types]);
    const recent = recentSuggestions.get(key);
    if (recent && recent.expiresAt > Date.now()) return recent.result;

    recentSuggestions.delete(key);
    if (recentSuggestions.size >= MAX_RECENT_SUGGESTIONS) {
        const oldest = recentSuggestions.keys().next().value;
        if (oldest !== undefined) recentSuggestions.delete(oldest);
    }

    const result = withHealthyReads(async () => {
        const data = await globalSearch(term, { limitPerGroup: 5, types });
        if (data.unavailable) throw new UncacheableRead(data);
        return data;
    });
    const entry = { expiresAt: Infinity, result };
    recentSuggestions.set(key, entry);
    void result.then(
        () => { entry.expiresAt = Date.now() + SUGGESTION_TTL_MS; },
        () => { if (recentSuggestions.get(key) === entry) recentSuggestions.delete(key); },
    );
    return result;
}

/**
 * Public autocomplete endpoint.
 * A Route Handler (not a Server Action) because it is called on every keystroke
 * and must be cacheable / abortable from the client.
 */
export async function GET(request: NextRequest) {
    const rawTerm = (request.nextUrl.searchParams.get('q') ?? '').trim();
    const term = rawTerm.slice(0, 80);
    const params = request.nextUrl.searchParams;
    const typeParam = params.get('types');
    // Even an allowlisted q can be accompanied by a private extra parameter,
    // duplicate q, or arbitrary types string. Never let those full URLs enter
    // a shared CDN key.
    const onlyPublicParams = [...params.keys()].every((key) => key === 'q' || key === 'types')
        && params.getAll('q').length === 1 && params.getAll('types').length <= 1;
    const rawTypes = typeParam?.split(',') ?? [];
    const knownTypes = typeParam === null || (typeParam.length > 0 && typeParam.length <= 100
        && new Set(rawTypes).size === rawTypes.length
        && rawTypes.every((type) => SEARCH_ENTITY_TYPES.some((known) => known === type)));
    const hasLegacyVisitorId = request.nextUrl.searchParams.has('aid');
    const log = request.nextUrl.searchParams.get('log') === '1';

    if (term.length < 2) {
        return NextResponse.json({ term, groups: [], total: 0, tookMs: 0 }, { headers: { 'Cache-Control': 'no-store' } });
    }

    const limited = await rateLimit(RATE_LIMITS.search);
    if (!limited.success) {
        return NextResponse.json(
            { error: 'Too many requests. Please slow down.' },
            { status: 429, headers: { 'Retry-After': String(limited.retryAfterSeconds), 'Cache-Control': 'no-store' } },
        );
    }

    const requestedTypes = typeParam ? typeParam.split(',') : undefined;
    const types = requestedTypes && SEARCH_ENTITY_TYPES.filter((type) => requestedTypes.includes(type));

    let result: Suggestions;
    let cacheControl = 'no-store';
    try {
        const editorialTopic = publicSearchTopic(term);
        result = await (editorialTopic ? getSuggestions(editorialTopic, types) : withHealthyReads(() => globalSearch(term, { limitPerGroup: 5, types })));
        // Requests with visitor-specific parameters or logging stay out of the shared CDN cache.
        if (editorialTopic && !result.unavailable && onlyPublicParams && knownTypes && !log && !hasLegacyVisitorId && rawTerm === term) {
            cacheControl = 'public, max-age=20, s-maxage=60';
        }
    } catch (error) {
        if (!(error instanceof UncacheableRead)) throw error;
        result = { ...(error.getFallback() as Suggestions), unavailable: true };
    }

    if (log && !result.unavailable) {
        void logSearchQuery({ term: searchAnalyticsTopic(term), resultCount: result.total, scope: 'autocomplete' });
    }
    return NextResponse.json({ ...result, term }, {
        headers: { 'Cache-Control': cacheControl },
    });
}
