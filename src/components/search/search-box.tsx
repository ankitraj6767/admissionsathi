'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { parseSearchScope, publicSearchResultHref, searchResultsHref, searchTerm, visibleSearchGroups } from '@/lib/search-results-presentation';
import type { SearchGroup, SearchHit } from '@/services/search.service';
import { directoryHref } from '@/lib/directory-query';
import { useDirectoryQueryScope } from '@/components/shared/directory-query-scope';
import { normalizeEditorialDirectory } from '@/lib/editorial-directory-query';
import { Icon } from '@/components/ui/icon';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useRecentSearches } from '@/hooks/use-recent-searches';
import { firstPartyAnalyticsEnabled, track } from '@/lib/analytics/client';
import { publicSearchTopic, searchAnalyticsTopic } from '@/lib/search-privacy';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';

const TYPE_ICONS: Record<string, string> = {
    college: 'Building2',
    course: 'GraduationCap',
    exam: 'FileText',
    article: 'Newspaper',
    scholarship: 'Award',
    predictor: 'Target',
    city: 'MapPin',
    state: 'Map',
};

/** Highlights the matched substring without using dangerouslySetInnerHTML. */
function Highlighted({ text, term }: { text: string; term: string }) {
    if (!term) return <>{text}</>;
    const index = text.toLowerCase().indexOf(term.toLowerCase());
    if (index === -1) return <>{text}</>;
    return (
        <>
            {text.slice(0, index)}
            <mark className="rounded bg-orange-100 px-0.5 text-orange-700">
                {text.slice(index, index + term.length)}
            </mark>
            {text.slice(index + term.length)}
        </>
    );
}

export interface SearchBoxProps {
    placeholder?: string;
    autoFocus?: boolean;
    size?: 'md' | 'lg';
    className?: string;
    onNavigate?: () => void;
    showRecent?: boolean;
    types?: string[];
    ariaLabel?: string;
    /** Optional module directory to search instead of the site-wide results page. */
    searchPath?: string;
    directoryParams?: Record<string, string | undefined>;
    initialQuery?: string;
    /** Modal panels must include results in normal flow, not clip an absolute dropdown. */
    panelPlacement?: 'dropdown' | 'inline';
}

/**
 * Debounced, keyboard-navigable autocomplete.
 * Results are fetched from `/api/search/suggest` (public Route Handler) with
 * request cancellation so fast typing never renders stale results.
 */
export function SearchBox({
    placeholder = 'Search Course, College, Exam or Keyword…',
    autoFocus = false,
    size = 'lg',
    className,
    onNavigate,
    showRecent = true,
    types,
    ariaLabel = 'Search courses, colleges and exams',
    searchPath,
    directoryParams,
    initialQuery = '',
    panelPlacement = 'dropdown',
}: SearchBoxProps) {
    const router = useRouter();
    const directoryScope = useDirectoryQueryScope(searchPath ?? '');
    const [term, setTerm] = useState(searchTerm(initialQuery));
    const [revision, setRevision] = useState(0);
    const [suggestions, setSuggestions] = useState<{ term: string; revision: number; groups: SearchGroup[]; typeFilter?: string; unavailable?: boolean } | null>(null);
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const debounced = useDebouncedValue(term, 260);
    const { recent, push, clear } = useRecentSearches();
    const typeFilter = types?.join(',');
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const listId = 'search-suggestions-' + useId();
    // A matching directory provider owns the newest in-flight query. Compose
    // the keyword with those exact facets rather than replacing them with the
    // older committed URL. Outside that provider, preserve the existing policy.
    // Static directory rewrites can share a build output for several empty facet
    // combinations. Read the actual public URL at submit time rather than the
    // representative build-time query embedded in the page.
    // Full-site search accepts only its sanitized q/type from the page, unlike
    // static directory rewrites that need to preserve the actual facet URL.
    const optimisticQuery = directoryScope?.optimisticQuery;
    const directoryQuery = useCallback(() => {
        if (optimisticQuery != null) return new URLSearchParams(optimisticQuery);
        const current=searchPath&&searchPath!=='/search'&&typeof window!=='undefined'&&window.location.pathname===searchPath
            ?new URLSearchParams(window.location.search):directoryParams??{};
        return searchPath==='/articles'?normalizeEditorialDirectory(current,'article').params:current;
    },[searchPath,directoryParams,optimisticQuery]);
    const appliedKeyword = optimisticQuery != null
        ? new URLSearchParams(optimisticQuery).get('q') : initialQuery;
    const navigateDirectory = useCallback((query: string | undefined) => {
        if (!searchPath) return;
        const href = directoryHref(searchPath, directoryQuery(), { q: query });
        if (directoryScope) {
            const next = new URL(href, 'https://directory.invalid').searchParams;
            directoryScope.navigate(next, (destination) => router.push(destination));
        } else router.push(href);
    }, [searchPath, directoryQuery, directoryScope, router]);
    const cleanTerm = searchTerm(term);
    // A previous fetch can resolve while a new keyword is being debounced.
    // Tag every response so stale suggestions can never be selected or announced.
    const currentSuggestions = suggestions?.term === cleanTerm && suggestions.typeFilter === typeFilter && suggestions.revision === revision ? suggestions : null;
    const groups = useMemo(() => currentSuggestions?.groups ?? [], [currentSuggestions]);
    const flatHits = useMemo(() => groups.flatMap((g) => g.hits), [groups]);
    const awaitingResults = open && cleanTerm.length >= 2 && !currentSuggestions;

    useEffect(() => {
        if (!open || cleanTerm.length < 2 || searchTerm(debounced) !== cleanTerm) return;

        const controller = new AbortController();

        const term = searchTerm(debounced);
        // Share public suggestions across visitors. The existing analytics
        // batch records completed searches, including CDN hits.
        const batchLog = firstPartyAnalyticsEnabled();
        const params = new URLSearchParams({ q: term });
        if (typeFilter) params.set('types', typeFilter);
        if (!batchLog) {
            // Sites without first-party events still use the private logging path.
            params.set('log', '1');
        }

        // Suggestions are public and rate-limited by network fingerprint, not
        // by a signed-in session. Never attach cookies or a page/query referrer.
        // Only reviewed educational topics may use the browser's public cache.
        fetch(`/api/search/suggest?${params}`, {
            signal: controller.signal, credentials: 'omit', referrerPolicy: 'no-referrer',
            cache: batchLog && publicSearchTopic(term) ? 'default' : 'no-store',
        })
            .then((res) => (res.ok ? res.json() : null))
            .then((data: { groups: SearchGroup[]; total: number; unavailable?: boolean } | null) => {
                if (controller.signal.aborted) return;
                const allowed = typeFilter?.split(',');
                const safeGroups = visibleSearchGroups(data?.groups ?? []).flatMap((group) => {
                    const hits = allowed ? group.hits.filter((hit) => allowed.includes(hit.type)) : group.hits;
                    return hits.length ? [{ ...group, hits }] : [];
                });
                const visibleCount = safeGroups.reduce((sum, group) => sum + group.hits.length, 0);
                const unavailable = !data || data.unavailable === true || !Array.isArray(data.groups) || !Number.isInteger(data.total) || data.total < 0 || data.total > visibleCount;
                setSuggestions({ term, revision, groups: safeGroups, typeFilter, unavailable });
                setActiveIndex(-1);
                if (!data || unavailable) return;
                track({
                    name: visibleCount === 0 ? ANALYTICS_EVENTS.searchZeroResults : ANALYTICS_EVENTS.search,
                    properties: { term: searchAnalyticsTopic(term), results: visibleCount, ...(batchLog ? { scope: 'autocomplete' } : {}) },
                });
            })
            .catch(() => {
                if (!controller.signal.aborted) setSuggestions({ term, revision, groups: [], typeFilter, unavailable: true });
            });

        return () => controller.abort();
    }, [debounced, cleanTerm, revision, typeFilter, open]);

    useEffect(() => {
        const onClickOutside = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
        };
        document.addEventListener('mousedown', onClickOutside);
        return () => document.removeEventListener('mousedown', onClickOutside);
    }, []);

    useEffect(() => {
        if (open && activeIndex >= 0) document.getElementById(listId + '-option-' + activeIndex)?.scrollIntoView?.({ block: 'nearest' });
    }, [open, activeIndex, listId]);

    const goTo = useCallback(
        (hit: SearchHit) => {
            // A native input update can precede React committing its new
            // render. Never follow an option from the preceding DOM query.
            const currentInput = searchTerm(inputRef.current?.value ?? term);
            if (currentInput !== cleanTerm || suggestions?.term !== cleanTerm || suggestions.typeFilter !== typeFilter || suggestions.revision !== revision) return;
            const href = publicSearchResultHref(hit.url);
            if (!href) return;
            push(currentInput);
            track({
                name: ANALYTICS_EVENTS.searchResultClick,
                properties: { term: searchAnalyticsTopic(term), type: hit.type },
            });
            setOpen(false);
            onNavigate?.();
            router.push(href);
        },
        [onNavigate, push, router, term, cleanTerm, suggestions, typeFilter, revision],
    );

    const submitSearch = useCallback(
        (value: string) => {
            const clean = searchTerm(value);
            if (clean.length < 2) return;
            push(clean);
            setOpen(false);
            onNavigate?.();
            if (!searchPath || searchPath === '/search') router.push(searchResultsHref(clean, parseSearchScope(directoryParams?.type)));
            else navigateDirectory(clean);
        },
        [onNavigate, push, router, searchPath, navigateDirectory, directoryParams?.type],
    );

    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActiveIndex((i) => flatHits.length ? Math.min(i + 1, flatHits.length - 1) : -1);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex((i) => Math.max(i - 1, -1));
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const currentInput = searchTerm(e.currentTarget.value);
            const hit = open && currentInput === cleanTerm ? flatHits[activeIndex] : undefined;
            if (hit) goTo(hit);
            else submitSearch(currentInput);
        } else if (e.key === 'Escape' && showPanel) {
            e.preventDefault();
            e.stopPropagation();
            setActiveIndex(-1);
            setOpen(false);
        }
    };

    const retrySuggestions=()=>{
        setActiveIndex(-1);
        setRevision(value=>value+1);
        inputRef.current?.focus();
    };
    const heightClass = size === 'lg' ? 'h-12' : 'h-11';
    const showPanel = open && (term.trim().length >= 2 || (showRecent && recent.length > 0));

    return (
        <div ref={containerRef} className={cn('relative w-full', className)} onBlur={(event) => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setActiveIndex(-1); }
        }}>
            <div className="flex min-w-0 items-stretch gap-2">
                <div className="relative min-w-0 flex-1">
                    <Search
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-soft"
                        aria-hidden
                    />
                    <input
                        type="search"
                        ref={inputRef}
                        maxLength={80}
                        role="combobox"
                        aria-expanded={showPanel}
                        aria-controls={showPanel ? listId : undefined}
                        aria-activedescendant={showPanel && flatHits[activeIndex] ? listId + '-option-' + activeIndex : undefined}
                        aria-autocomplete="list"
                        aria-label={ariaLabel}
                        autoFocus={autoFocus}
                        value={term}
                        placeholder={placeholder}
                        onChange={(e) => {
                            setTerm(e.target.value.slice(0, 80));
                            setRevision(value=>value+1);
                            setActiveIndex(-1);
                            setOpen(true);
                        }}
                        onFocus={() => { setActiveIndex(-1); setOpen(true); }}
                        onKeyDown={onKeyDown}
                        className={cn(
                            'w-full rounded-xl border border-line bg-white pl-10 text-sm text-ink [&::-webkit-search-cancel-button]:appearance-none outline-none transition-colors placeholder:text-ink-soft/85 focus:border-navy-300 focus:ring-2 focus:ring-navy-100',
                            term ? 'pr-[4.5rem]' : 'pr-3',
                            heightClass,
                        )}
                    />
                    <div className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center gap-1">
                        {awaitingResults ? <Loader2 className="h-4 w-4 animate-spin text-ink-soft" aria-hidden /> : null}
                        {term ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setTerm('');
                                    setRevision(value=>value+1);
                                    setSuggestions(null);
                                    setActiveIndex(-1);
                                    if (searchPath && appliedKeyword) {
                                        setOpen(false);
                                        onNavigate?.();
                                        if (searchPath === '/search') router.push(searchResultsHref('', parseSearchScope(directoryParams?.type)));
                                        else navigateDirectory(undefined);
                                    } else {
                                        inputRef.current?.focus();
                                    }
                                }}
                                aria-label="Clear search"
                                className="inline-flex h-11 w-11 items-center justify-center rounded-full text-ink-soft hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy-700"
                            >
                                <X className="h-3.5 w-3.5" aria-hidden />
                            </button>
                        ) : null}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => submitSearch(inputRef.current?.value ?? term)}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-navy px-3 text-sm font-bold text-white hover:bg-navy-800"
                >
                    Search
                </button>
            </div>

            {showPanel ? (
                <div
                    data-search-panel={panelPlacement}
                    className={cn('rounded-panel border border-line bg-white p-2',
                        panelPlacement==='inline'?'relative mt-2':'absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-[min(70dvh,460px)] overflow-y-auto overscroll-contain shadow-pop')}
                >
                    {term.trim().length < 2 && recent.length > 0 ? (
                        <div className="px-1.5 py-1">
                            <div className="mb-1 flex items-center justify-between">
                                <p className="text-[10.5px] font-bold uppercase tracking-wider text-ink-soft">
                                    Recent common searches
                                </p>
                                <button
                                    type="button"
                                    onClick={clear}
                                    aria-label="Clear recent common searches"
                                    className="inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-semibold text-ink-soft hover:text-orange focus-visible:outline focus-visible:outline-2"
                                >
                                    Clear
                                </button>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {recent.map((r) => (
                                    <button
                                        key={r}
                                        type="button"
                                        onClick={() => {
                                            setTerm(r); setRevision(value=>value+1); setActiveIndex(-1); inputRef.current?.focus();
                                        }}
                                        className="chip min-h-11 px-3 focus-visible:outline focus-visible:outline-2"
                                    >
                                        {r}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : null}

                    {awaitingResults ? <p role="status" className="p-3 text-sm text-ink-soft">Finding matches…</p> : null}

                    {cleanTerm.length >= 2 && groups.length === 0 && !awaitingResults ? (
                        <div className="px-3 py-4 text-center">
                            <p role="status" className="text-sm font-semibold text-ink">{currentSuggestions?.unavailable ? "Suggestions unavailable" : `No matches for “${cleanTerm}”`}</p>
                            <p className="mt-1 text-xs text-ink-soft">
                                {currentSuggestions?.unavailable ? 'Retry suggestions or run a full search.' : 'Try an abbreviation such as IIT Delhi or a course such as B.Tech.'}
                            </p>
                            <div className="mt-2 flex flex-wrap justify-center gap-2">
                                {currentSuggestions?.unavailable&&<button type="button" onClick={retrySuggestions} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 focus-visible:outline focus-visible:outline-2">Retry suggestions</button>}
                                <button type="button" className="inline-flex min-h-11 items-center rounded-xl bg-navy-50 px-3 text-xs font-bold text-navy-700 focus-visible:outline focus-visible:outline-2" onClick={() => submitSearch(inputRef.current?.value??term)}>
                                    {searchPath && searchPath!=='/search' ? 'Search this directory' : 'Search all content'}
                                </button>
                            </div>
                        </div>
                    ) : null}

                    {!awaitingResults && flatHits.length > 0 && <p role="status" className="sr-only">{flatHits.length} suggestion{flatHits.length===1?'':'s'} available</p>}
                    {!awaitingResults && groups.length > 0 && currentSuggestions?.unavailable && <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                        <p role="status" className="text-xs font-semibold text-amber-900">Some suggestions are unavailable.</p>
                        <button type="button" onClick={retrySuggestions} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-xs font-bold text-navy-700 focus-visible:outline focus-visible:outline-2">Retry suggestions</button>
                    </div>}
                    <div id={listId} role="listbox" aria-label="Search suggestions" aria-busy={awaitingResults || undefined}>
                    {groups.map((group, groupIndex) => (
                        <div key={`${group.type}-${group.label}`} role="group" aria-label={group.label} className="mb-1 last:mb-0">
                            <p aria-hidden="true" className="px-2 py-1 text-[10.5px] font-bold uppercase tracking-wider text-ink-soft">
                                {group.label}
                            </p>
                            <ul role="presentation">
                                {group.hits.map((hit, hitIndex) => {
                                    const index = groups.slice(0, groupIndex).reduce((sum, previousGroup) => sum + previousGroup.hits.length, 0) + hitIndex;
                                    return (
                                        <li key={`${hit.type}-${hit.id}`} role="presentation">
                                            <button
                                                type="button"
                                                role="option"
                                                tabIndex={-1}
                                                onMouseDown={(event) => event.preventDefault()}
                                                id={listId + '-option-' + index}
                                                aria-selected={index === activeIndex}
                                                onMouseEnter={() => setActiveIndex(index)}
                                                onClick={() => goTo(hit)}
                                                className={cn(
                                                    'flex min-h-12 w-full items-center gap-2.5 rounded-[10px] px-2 py-2 text-left transition-colors',
                                                    index === activeIndex ? 'bg-navy-50' : 'hover:bg-muted',
                                                )}
                                            >
                                                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-navy-50 text-navy-700">
                                                    <Icon name={TYPE_ICONS[hit.type] ?? 'Search'} className="h-4 w-4" />
                                                </span>
                                                <span className="min-w-0 flex-1">
                                                    <span className="block break-words text-sm font-semibold text-ink">
                                                        <Highlighted text={hit.label} term={term.trim()} />
                                                    </span>
                                                    {hit.sublabel ? (
                                                        <span className="block break-words text-xs text-ink-soft">{hit.sublabel}</span>
                                                    ) : null}
                                                </span>
                                                {hit.meta ? (
                                                    <span className="max-w-[30%] break-words text-right text-xs font-semibold text-ink-soft">{hit.meta}</span>
                                                ) : null}
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </div>
                    ))}
                    </div>
                </div>
            ) : null}
        </div>
    );
}
