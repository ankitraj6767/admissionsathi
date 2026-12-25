'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { ArrowRight, Loader2, Plus, Search, Star, X } from 'lucide-react';
import { Card } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { SafeLink } from '@/components/shared/safe-link';
import { useComparison } from '@/hooks/use-comparison';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { COMPARISON_MAX, normalizeComparisonSlugs, reportedComparisonNumber, reportedStudentRating } from '@/lib/college-comparison';
import { publicDestination } from '@/lib/public-settings';
import { formatCompactINR, initials } from '@/lib/utils';
import type { MiniCollege } from '@/services/mini-college.service';

type CollegeHit = { slug: string; label: string; sublabel?: string };
type SearchResponse = { key: string; status: 'ready' | 'unavailable'; hits: CollegeHit[] };
type MiniResponse = { key: string; status: 'ready' | 'unavailable'; colleges: MiniCollege[] };

function validSlug(value: unknown): value is string {
    return typeof value === 'string' && /^[a-z0-9][a-z0-9-]{0,139}$/.test(value);
}

/** Accept exactly the canonical relative college detail destination, never a URL fragment or an external suggestion. */
function readCollegeHits(response: unknown): CollegeHit[] {
    if (!response || typeof response !== 'object' || !('groups' in response) || !Array.isArray(response.groups)) return [];
    const hits = new Map<string, CollegeHit>();
    for (const group of response.groups) {
        if (!group || group.type !== 'college' || !Array.isArray(group.hits)) continue;
        for (const hit of group.hits) {
            if (!hit || typeof hit.url !== 'string' || typeof hit.label !== 'string' || !hit.label.trim()) continue;
            const slug = /^\/colleges\/([a-z0-9][a-z0-9-]{0,139})\/?$/.exec(hit.url)?.[1];
            if (!slug || hits.has(slug)) continue;
            hits.set(slug, { slug, label: hit.label.trim(), sublabel: typeof hit.sublabel === 'string' ? hit.sublabel : undefined });
        }
    }
    return [...hits.values()];
}

function readMiniColleges(value: unknown): MiniCollege[] {
    if (!Array.isArray(value)) return [];
    const records = new Map<string, MiniCollege>();
    for (const row of value) {
        if (!row || typeof row !== 'object' || !validSlug(row.slug) || typeof row.name !== 'string' || !row.name.trim()) continue;
        if (records.has(row.slug)) continue;
        records.set(row.slug, {
            id: typeof row.id === 'string' && row.id ? row.id : row.slug,
            slug: row.slug,
            name: row.name.trim(),
            shortName: typeof row.shortName === 'string' && row.shortName.trim() ? row.shortName.trim() : undefined,
            logoUrl: typeof row.logoUrl === 'string' ? row.logoUrl : undefined,
            location: typeof row.location === 'string' ? row.location : '',
            ownership: typeof row.ownership === 'string' ? row.ownership : '',
            rating: typeof row.rating === 'number' ? row.rating : 0,
            ratingCount: typeof row.ratingCount === 'number' && Number.isInteger(row.ratingCount) && row.ratingCount > 0 ? row.ratingCount : 0,
            annualFee: typeof row.annualFee === 'number' ? row.annualFee : undefined,
        });
    }
    return [...records.values()];
}

function comparisonUrl(slugs: string[]): string {
    return slugs.length >= 2 ? `/compare-colleges?colleges=${slugs.map(encodeURIComponent).join(',')}` : '/compare-colleges';
}

/** A CMS landing link must never implicitly pick comparison defaults or a saved share. */
function comparisonLandingUrl(value?: string): string {
    const destination = publicDestination(value);
    if (!destination) return '/compare-colleges';
    try {
        const local = destination.startsWith('/');
        const url = new URL(destination, 'https://homepage.invalid');
        if (url.pathname.replace(/\/$/, '') === '/compare-colleges') {
            url.searchParams.delete('colleges');
            url.searchParams.delete('share');
        }
        return local ? url.pathname + url.search + url.hash : url.href;
    } catch {
        return '/compare-colleges';
    }
}

function CollegeAvatar({ college }: { college: MiniCollege }) {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const url = publicDestination(college.logoUrl);
    return (
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-navy-50 text-xs font-bold text-navy-700">
            {url && failedUrl !== url ? (
                // CMS media may live on a permitted external host. A failed
                // image must not take down the shortlist or hide its choices.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt="" decoding="async" loading="lazy" className="h-full w-full object-contain p-1" onError={() => setFailedUrl(url)} />
            ) : initials(college.shortName ?? college.name)}
        </span>
    );
}

function SelectedCollege({ slug, college, detailStatus, onRemove }: {
    slug: string;
    college?: MiniCollege;
    detailStatus: 'loading' | 'unavailable' | 'missing' | 'ready';
    onRemove: () => void;
}) {
    const name = college?.name ?? slug.replace(/-/g, ' ');
    const rating = college ? reportedStudentRating(college.rating, college.ratingCount) : null;
    const fee = college ? reportedComparisonNumber(college.annualFee) : null;
    return (
        <li className="min-w-0 rounded-2xl border border-line bg-white p-3">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-1">
                {college ? <CollegeAvatar college={college} /> : <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-50 text-xs font-bold text-navy-700">{initials(name)}</span>}
                <button type="button" onClick={onRemove} aria-label={`Remove ${name} from comparison`} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-ink-soft hover:bg-red-50 hover:text-red-alert focus-visible:outline-2 focus-visible:outline-red-alert">
                    <X className="h-4 w-4" aria-hidden />
                </button>
            </div>
            <Link href={`/colleges/${slug}`} className="mt-2 flex min-h-11 items-center break-words text-sm font-extrabold leading-snug text-navy-900 hover:underline">{college?.shortName ?? name}</Link>
            {college ? (
                <>
                    <p className="mt-1 break-words text-xs text-ink-soft">{[college.ownership, college.location].filter(Boolean).join(' · ') || 'Location and ownership not recorded'}</p>
                    <div className="mt-2">
                        {rating !== null ? (
                            <p className="flex min-w-0 flex-wrap items-center gap-1 text-xs font-semibold text-ink" aria-label={`Rated ${rating.toFixed(1)} out of 5, ${college.ratingCount} reviews`}>
                                <Star className="h-3.5 w-3.5 shrink-0 fill-amber-alert text-amber-alert" aria-hidden />
                                <span>{rating.toFixed(1)}/5</span>
                                <span className="min-w-0 break-words font-medium text-ink-soft">· {college.ratingCount.toLocaleString('en-IN')} reviews</span>
                            </p>
                        ) : <span className="text-xs text-ink-soft">No rating recorded</span>}
                    </div>
                    <div className="mt-2 rounded-xl bg-muted/50 p-2 text-xs">
                        <p className="text-ink-soft">Recorded annual fee from</p>
                        <p className="mt-1 break-words font-bold text-navy-900">{fee !== null ? formatCompactINR(fee) : 'Not recorded'}</p>
                    </div>
                </>
            ) : (
                <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                    {detailStatus === 'loading' ? 'Loading college details…' : detailStatus === 'unavailable' ? 'Details temporarily unavailable. Your selection is kept.' : 'College details not returned by the current catalogue. You can remove this choice.'}
                </p>
            )}
        </li>
    );
}

/** Homepage starter suggestions and the actual browser tray are deliberately separate. */
export function CompareCollegesWidget({
    heading,
    description,
    ctaLabel,
    ctaUrl,
    maxColleges,
    suggestionLimit = 3,
    defaultSlugs,
    defaultColleges,
}: {
    heading: string;
    description?: string;
    ctaLabel?: string;
    ctaUrl?: string;
    maxColleges: number;
    suggestionLimit?: number;
    defaultSlugs: string[];
    defaultColleges: MiniCollege[];
}) {
    // Preserve shared choices made elsewhere, even when the homepage editor
    // configures a smaller add limit than the global comparison tray.
    const { slugs, ready, add, remove, clear } = useComparison();
    const capacity = Number.isFinite(maxColleges) ? Math.max(2, Math.min(COMPARISON_MAX, Math.floor(maxColleges))) : COMPARISON_MAX;
    const starterLimit = Number.isFinite(suggestionLimit) ? Math.max(0, Math.min(capacity, Math.floor(suggestionLimit))) : Math.min(3, capacity);
    const activeSlugs = ready ? normalizeComparisonSlugs(slugs) : [];
    const activeSet = new Set(activeSlugs);
    const canAdd = ready && activeSlugs.length < capacity;
    const summaries = new Map(readMiniColleges(defaultColleges).map(college => [college.slug, college]));
    const configuredSlugs = normalizeComparisonSlugs(defaultSlugs);
    const candidateSlugs = configuredSlugs.length ? configuredSlugs : [...summaries.keys()];
    const starters = candidateSlugs.flatMap(slug => {
        const college = summaries.get(slug);
        return college ? [college] : [];
    }).slice(0, starterLimit);
    const availableStarters = starters.filter(college => !activeSet.has(college.slug));
    const batch = availableStarters.slice(0, Math.max(0, capacity - activeSlugs.length));

    const [mini, setMini] = useState<MiniResponse>();
    const [miniRevision, setMiniRevision] = useState(0);
    const [pickerOpen, setPickerOpen] = useState(false);
    const [searchInput, setSearchInput] = useState({ text: '', revision: 0 });
    const [searchResult, setSearchResult] = useState<SearchResponse>();
    const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
    const pickerId = useId();
    const headingId = useId();
    const inputRef = useRef<HTMLInputElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const compareLinkRef = useRef<HTMLAnchorElement>(null);
    const returnFocusRef = useRef(false);
    const showPicker = pickerOpen && canAdd;

    const missingRequest = activeSlugs.filter(slug => !summaries.has(slug)).join(',');
    const miniKey = `${missingRequest}:${miniRevision}`;
    const currentMini = missingRequest && mini?.key === miniKey ? mini : undefined;
    const miniStatus = !missingRequest || currentMini?.status === 'ready' ? 'ready' : currentMini?.status === 'unavailable' ? 'unavailable' : 'loading';
    const fetched = new Map(currentMini?.status === 'ready' ? currentMini.colleges.map(college => [college.slug, college]) : []);

    useEffect(() => {
        if (!ready || !missingRequest) return;
        const abort = new AbortController();
        const params = new URLSearchParams({ slugs: missingRequest });
        fetch(`/api/colleges/mini?${params}`, { signal: abort.signal, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' })
            .then(async response => {
                if (!response.ok) throw Error('College details unavailable');
                const body = await response.json() as { colleges?: unknown; unavailable?: boolean };
                if (body?.unavailable || !Array.isArray(body?.colleges)) throw Error('College details unavailable');
                if (!abort.signal.aborted) {
                    const requested = new Set(missingRequest.split(','));
                    setMini({ key: miniKey, status: 'ready', colleges: readMiniColleges(body.colleges).filter(college => requested.has(college.slug)) });
                }
            })
            .catch(() => {
                if (!abort.signal.aborted) setMini({ key: miniKey, status: 'unavailable', colleges: [] });
            });
        return () => abort.abort();
    }, [ready, missingRequest, miniKey]);

    const term = searchInput.text.trim().slice(0, 80);
    const debounced = useDebouncedValue(term, 260);
    const searchKey = `${term}:${searchInput.revision}`;
    const currentSearch = showPicker && term.length >= 2 && term === debounced && searchResult?.key === searchKey ? searchResult : undefined;
    const searchableHits = currentSearch?.status === 'ready' ? currentSearch.hits.filter(hit => !activeSet.has(hit.slug)) : [];
    const searchPending = showPicker && term.length >= 2 && !currentSearch;

    useEffect(() => {
        // Changing the immediate term aborts the old request before the new
        // term finishes debouncing; only that exact request may settle its UI.
        if (!showPicker || term.length < 2 || term !== debounced) return;
        const abort = new AbortController();
        const params = new URLSearchParams({ q: term, types: 'college' });
        fetch(`/api/search/suggest?${params}`, { signal: abort.signal })
            .then(async response => {
                if (!response.ok) throw Error('Search unavailable');
                const body = await response.json() as { groups?: unknown; unavailable?: boolean; term?: string };
                if (body?.unavailable || !Array.isArray(body?.groups) || (typeof body.term === 'string' && body.term !== term)) throw Error('Search unavailable');
                if (!abort.signal.aborted) setSearchResult({ key: searchKey, status: 'ready', hits: readCollegeHits(body) });
            })
            .catch(() => {
                if (!abort.signal.aborted) setSearchResult({ key: searchKey, status: 'unavailable', hits: [] });
            });
        return () => abort.abort();
    }, [showPicker, term, debounced, searchKey]);

    useEffect(() => {
        if (showPicker) inputRef.current?.focus();
        else if (returnFocusRef.current) {
            returnFocusRef.current = false;
            (triggerRef.current ?? compareLinkRef.current)?.focus();
        }
    }, [showPicker]);

    const closePicker = () => {
        returnFocusRef.current = true;
        setPickerOpen(false);
        setSearchInput(previous => ({ text: '', revision: previous.revision + 1 }));
    };

    function pickCollege(slug: string, name: string, close = false) {
        if (!ready || !validSlug(slug)) return;
        const result = add(slug, capacity);
        if (result.ok) {
            setNotice({ text: `${name} added to your comparison.`, error: false });
            if (close) closePicker();
        } else {
            setNotice({ text: result.error, error: true });
        }
    }

    function pickStarters() {
        if (!ready || batch.length === 0) return;
        let added = 0;
        for (const college of batch) {
            const result = add(college.slug, capacity);
            if (!result.ok) break;
            added += 1;
        }
        setNotice({
            text: added ? `Added ${added} suggested ${added === 1 ? 'college' : 'colleges'} to your comparison.` : 'No space for more colleges. Remove a choice before adding another.',
            error: added === 0,
        });
    }

    const href = comparisonUrl(activeSlugs);
    const landing = activeSlugs.length >= 2 ? href : comparisonLandingUrl(ctaUrl);
    const landingLabel = activeSlugs.length >= 2 ? ctaLabel?.trim() || 'View comparison' : ctaLabel?.trim() && !/^view comparison$/i.test(ctaLabel.trim()) ? ctaLabel : 'Open compare page';

    return (
        <Card as="section" aria-labelledby={headingId} className="min-w-0">
            <div className="mb-3 flex min-w-0 flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                    <h2 id={headingId} className="section-title break-words text-[15px] md:text-[17px]">{heading}</h2>
                    {description ? <p className="mt-1 break-words text-xs leading-relaxed text-ink-soft">{description}</p> : null}
                </div>
                {landing.startsWith('/') ? <Link href={landing} className="inline-flex min-h-11 items-center gap-1 text-xs font-bold text-navy-700 hover:underline">{landingLabel}<ArrowRight className="h-3.5 w-3.5" aria-hidden /></Link> : <SafeLink href={landing} className="min-h-11 text-xs font-bold text-navy-700 hover:underline">{landingLabel}</SafeLink>}
            </div>

            <div className="rounded-2xl border border-navy-100 bg-navy-50/55 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 className="text-sm font-extrabold text-navy-900">Your selected colleges</h3>
                        <p role="status" className="mt-1 text-xs font-semibold text-ink-soft">{ready ? `${activeSlugs.length} selected` : 'Loading your browser tray…'}{ready && activeSlugs.length <= capacity ? ` · up to ${capacity}` : ''}</p>
                    </div>
                    {ready && activeSlugs.length > 0 ? (
                        <button type="button" onClick={() => { clear(); setNotice({ text: 'Comparison tray cleared.', error: false }); }} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-xs font-bold text-navy-700 hover:bg-navy-50">Clear comparison tray</button>
                    ) : null}
                </div>
                {ready && activeSlugs.length === 0 ? (
                    <p className="mt-3 rounded-xl border border-dashed border-navy-200 bg-white/80 p-3 text-sm leading-relaxed text-ink-soft">No colleges selected. Search or choose a suggestion to start; your choices stay in this browser.</p>
                ) : null}
                {activeSlugs.length > capacity ? <p className="mt-2 text-xs text-ink-soft">Your shared tray has more choices than this widget’s add limit ({capacity}). All existing choices are kept.</p> : null}
                {activeSlugs.length > 0 ? (
                    <ul aria-label="Selected colleges" className="mt-3 grid min-w-0 grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                        {activeSlugs.map(slug => {
                            const college = summaries.get(slug) ?? fetched.get(slug);
                            return <SelectedCollege key={slug} slug={slug} college={college} detailStatus={college ? 'ready' : miniStatus === 'ready' ? 'missing' : miniStatus} onRemove={() => { remove(slug); setNotice({ text: `${college?.name ?? slug.replace(/-/g, ' ')} removed from your comparison.`, error: false }); }} />;
                        })}
                    </ul>
                ) : null}
                {miniStatus === 'loading' && missingRequest ? <p role="status" className="mt-2 flex items-center gap-1.5 text-xs text-ink-soft"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Loading selected college details…</p> : null}
                {miniStatus === 'unavailable' ? <div role="status" className="mt-3 rounded-xl border border-orange-100 bg-orange-50 p-3 text-xs leading-relaxed text-orange-700">
                    College details are temporarily unavailable. Your selected colleges have not changed.
                    <button type="button" onClick={() => setMiniRevision(value => value + 1)} className="mt-1 block min-h-11 font-bold underline underline-offset-2">Retry college details</button>
                </div> : null}
            </div>

            {canAdd ? (
                <div className="mt-3">
                    <button type="button" ref={triggerRef} aria-expanded={showPicker} aria-controls={showPicker ? pickerId : undefined} onClick={() => showPicker ? closePicker() : setPickerOpen(true)}
                        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-navy-200 bg-white px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500">
                        {showPicker ? <X className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
                        {showPicker ? 'Close search' : 'Search colleges to add'}
                    </button>
                    {showPicker ? (
                        <div id={pickerId} className="mt-2 min-w-0 rounded-2xl border border-line bg-white p-3 shadow-card" onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); closePicker(); } }}>
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-ink-soft" aria-hidden />
                                <input ref={inputRef} type="search" value={searchInput.text} maxLength={80}
                                    onChange={event => { const text = event.target.value; setSearchInput(previous => ({ text, revision: previous.revision + (previous.text.trim() === text.trim() ? 0 : 1) })); }}
                                    placeholder="College name or location" aria-label="Search colleges to compare" className="min-h-11 w-full min-w-0 rounded-xl border border-line pl-9 pr-3 text-sm text-ink outline-none focus:border-navy-300" />
                            </div>
                            {term.length < 2 ? <p className="mt-2 text-xs text-ink-soft">Enter at least two characters.</p> : null}
                            {searchPending ? <p role="status" className="mt-2 flex items-center gap-2 text-xs text-ink-soft"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Searching colleges…</p> : null}
                            {currentSearch?.status === 'unavailable' ? <div role="status" className="mt-2 rounded-xl bg-orange-50 p-3 text-xs text-orange-700">
                                College search is temporarily unavailable. Your tray has not changed.
                                <button type="button" onClick={() => setSearchInput(previous => ({ ...previous, revision: previous.revision + 1 }))} className="mt-1 block min-h-11 font-bold underline underline-offset-2">Retry search</button>
                            </div> : null}
                            {currentSearch?.status === 'ready' && currentSearch.hits.length === 0 ? <p role="status" className="mt-2 p-2 text-xs text-ink-soft">No colleges match this search.</p> : null}
                            {currentSearch?.status === 'ready' && currentSearch.hits.length > 0 && searchableHits.length === 0 ? <p role="status" className="mt-2 p-2 text-xs text-ink-soft">Matching colleges are already selected.</p> : null}
                            {searchableHits.length > 0 ? (
                                <ul aria-label="College search results" className="mt-2 max-h-64 space-y-1 overflow-y-auto overscroll-contain">
                                    {searchableHits.map(hit => (
                                        <li key={hit.slug}>
                                            <button type="button" onClick={() => pickCollege(hit.slug, hit.label, true)} aria-label={`Add ${hit.label} to comparison`} className="flex min-h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border border-line p-2.5 text-left hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-500">
                                                <span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold text-navy-900">{hit.label}</span>{hit.sublabel ? <span className="block break-words text-xs text-ink-soft">{hit.sublabel}</span> : null}</span>
                                                <Plus className="h-4 w-4 shrink-0 text-navy-700" aria-hidden />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </div>
                    ) : null}
                </div>
            ) : null}

            {availableStarters.length > 0 && (!ready || canAdd) ? (
                <section aria-label="Suggested starters" className="mt-4 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                            <h3 className="text-sm font-extrabold text-navy-900">Suggested starters</h3>
                            <p className="mt-1 text-xs text-ink-soft">Suggestions only — not selected.</p>
                        </div>
                        {canAdd && batch.length > 1 ? <button type="button" onClick={pickStarters} className="min-h-11 rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-navy-50">Add {batch.length} suggestions</button> : null}
                    </div>
                    <ul className="space-y-2">
                        {availableStarters.map(college => (
                            <li key={college.slug} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-line bg-white p-2.5">
                                <CollegeAvatar college={college} />
                                <div className="min-w-0 flex-1">
                                    <Link href={`/colleges/${college.slug}`} className="block break-words text-xs font-bold leading-snug text-navy-900 hover:underline">{college.shortName ?? college.name}</Link>
                                    {college.location ? <p className="mt-1 break-words text-[11px] text-ink-soft">{college.location}</p> : null}
                                </div>
                                <button type="button" disabled={!canAdd} onClick={() => pickCollege(college.slug, college.name)} aria-label={`Add ${college.name} to comparison`} className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-navy-50 text-navy-700 hover:bg-navy-100 focus-visible:outline-2 focus-visible:outline-navy-500 disabled:opacity-50">
                                    <Plus className="h-4 w-4" aria-hidden />
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}

            {notice ? <p role={notice.error ? 'alert' : 'status'} className="mt-3 break-words text-xs font-semibold text-navy-700">{notice.text}</p> : null}

            <div className="mt-4 flex min-w-0 flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <p className="min-w-0 flex-1 text-xs leading-relaxed text-ink-soft">{activeSlugs.length < 2 ? 'Choose at least two colleges to compare.' : 'Compare recorded fees, rankings and placement details. Confirm current figures with each institution.'}</p>
                {ready && activeSlugs.length >= 2 ? (
                    <Button asChild size="md" variant="navy"><Link href={href} ref={compareLinkRef}>Compare Now</Link></Button>
                ) : <Button type="button" size="md" variant="outline" disabled>Compare Now</Button>}
            </div>
        </Card>
    );
}
