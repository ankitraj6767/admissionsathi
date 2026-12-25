'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { parseSearchScope, publicSearchResultHref, searchResultsHref, searchTerm, visibleSearchGroups } from '@/lib/search-results-presentation';
import type { SearchGroup, SearchHit } from '@/services/search.service';
import { directoryHref } from '@/lib/directory-query';
import { Icon } from '@/components/ui/icon';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useRecentSearches } from '@/hooks/use-recent-searches';
import { firstPartyAnalyticsEnabled, track } from '@/lib/analytics/client';
import { searchAnalyticsTopic } from '@/lib/search-privacy';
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
}: SearchBoxProps) {
    const router = useRouter();
    const [term, setTerm] = useState(searchTerm(initialQuery));
    const [suggestions, setSuggestions] = useState<{ term: string; groups: SearchGroup[]; typeFilter?: string; unavailable?: boolean } | null>(null);
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(-1);
    const debounced = useDebouncedValue(term, 260);
    const { recent, push, clear } = useRecentSearches();
    const typeFilter = types?.join(',');
    const containerRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const listId = 'search-suggestions-' + useId();
    // Static directory rewrites can share a build output for several empty facet
    // combinations. Read the actual public URL at submit time rather than the
    // representative build-time query embedded in the page.
    // Full-site search accepts only its sanitized q/type from the page, unlike
    // static directory rewrites that need to preserve the actual facet URL.
    const directoryQuery = useCallback(() => searchPath && searchPath !== '/search' && typeof window !== 'undefined' && window.location.pathname === searchPath
        ? new URLSearchParams(window.location.search) : directoryParams ?? {}, [searchPath, directoryParams]);
    const cleanTerm = searchTerm(term);
    // A previous fetch can resolve while a new keyword is being debounced.
    // Tag every response so stale suggestions can never be selected or announced.
    const groups = useMemo(() => suggestions?.term === cleanTerm && suggestions.typeFilter === typeFilter ? suggestions.groups : [], [suggestions, cleanTerm, typeFilter]);
    const flatHits = useMemo(() => groups.flatMap((g) => g.hits), [groups]);
    const awaitingResults = open && cleanTerm.length >= 2 && (suggestions?.term !== cleanTerm || suggestions.typeFilter !== typeFilter);

    useEffect(() => {
        if (!open || searchTerm(debounced).length < 2) return;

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

        fetch(`/api/search/suggest?${params}`, { signal: controller.signal })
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
                setSuggestions({ term, groups: safeGroups, typeFilter, unavailable });
                setActiveIndex(-1);
                if (!data || unavailable) return;
                track({
                    name: visibleCount === 0 ? ANALYTICS_EVENTS.searchZeroResults : ANALYTICS_EVENTS.search,
                    properties: { term: searchAnalyticsTopic(term), results: visibleCount, ...(batchLog ? { scope: 'autocomplete' } : {}) },
                });
            })
            .catch(() => {
                if (!controller.signal.aborted) setSuggestions({ term, groups: [], typeFilter, unavailable: true });
            });

        return () => controller.abort();
    }, [debounced, typeFilter, open]);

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
            if (currentInput !== cleanTerm || suggestions?.term !== cleanTerm || suggestions.typeFilter !== typeFilter) return;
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
        [onNavigate, push, router, term, cleanTerm, suggestions, typeFilter],
    );

    const submitSearch = useCallback(
        (value: string) => {
            const clean = searchTerm(value);
            if (clean.length < 2) return;
            push(clean);
            setOpen(false);
            onNavigate?.();
            router.push(!searchPath || searchPath === '/search'
                ? searchResultsHref(clean, parseSearchScope(directoryParams?.type))
                : directoryHref(searchPath, directoryQuery(), { q: clean }));
        },
        [onNavigate, push, router, searchPath, directoryQuery, directoryParams?.type],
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
                            setActiveIndex(-1);
                            setOpen(true);
                        }}
                        onFocus={() => { setActiveIndex(-1); setOpen(true); }}
                        onKeyDown={onKeyDown}
                        className={cn(
                            'w-full rounded-xl border border-line bg-white pl-10 text-sm text-ink [&::-webkit-search-cancel-button]:appearance-none outline-none transition-colors placeholder:text-ink-soft/85 focus:border-navy-300 focus:ring-2 focus:ring-navy-100',
                            term ? 'pr-16' : 'pr-3',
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
                                    setSuggestions(null);
                                    setActiveIndex(-1);
                                    if (searchPath && initialQuery) {
                                        setOpen(false);
                                        onNavigate?.();
                                        router.push(searchPath === '/search'
                                            ? searchResultsHref('', parseSearchScope(directoryParams?.type))
                                            : directoryHref(searchPath, directoryQuery(), { q: undefined }));
                                    } else {
                                        inputRef.current?.focus();
                                    }
                                }}
                                aria-label="Clear search"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-muted"
                            >
                                <X className="h-3.5 w-3.5" aria-hidden />
                            </button>
                        ) : null}
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => submitSearch(term)}
                    className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-navy px-3 text-sm font-bold text-white hover:bg-navy-800"
                >
                    Search
                </button>
            </div>

            {showPanel ? (
                <div
                    className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-[min(70vh,460px)] overflow-y-auto rounded-panel border border-line bg-white p-2 shadow-pop"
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
                                    className="text-[11px] font-semibold text-ink-soft hover:text-orange"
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
                                            setTerm(r); setActiveIndex(-1); inputRef.current?.focus();
                                        }}
                                        className="chip"
                                    >
                                        {r}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : null}

                    {awaitingResults ? <p role="status" className="p-3 text-sm text-ink-soft">Finding matches…</p> : null}

                    {term.trim().length >= 2 && groups.length === 0 && !awaitingResults ? (
                        <div className="px-3 py-6 text-center">
                            <p className="text-[13px] font-semibold text-ink">{suggestions?.unavailable ? "Suggestions unavailable" : `No matches for “${term.trim()}”`}</p>
                            <p className="mt-1 text-[12px] text-ink-soft">
                                {suggestions?.unavailable ? 'Retry shortly, or ' : 'Try an abbreviation such as IIT Delhi or a course such as B.Tech, or '}
                                <button
                                    type="button"
                                    className="font-semibold text-orange hover:underline"
                                    onClick={() => submitSearch(term)}
                                >
                                    {searchPath ? 'search this directory' : 'search all content'}
                                </button>
                                .
                            </p>
                        </div>
                    ) : null}

                    {!awaitingResults && groups.length > 0 && suggestions?.unavailable && <p role="status" className="px-3 py-2 text-xs font-semibold text-amber-900">Some suggestions are unavailable. Run a full search to retry.</p>}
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
