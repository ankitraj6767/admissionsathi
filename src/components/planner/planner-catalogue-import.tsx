'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { useComparison } from '@/hooks/use-comparison';
import { isDuplicatePlan, MAX_PLAN_ITEMS, type PlanInput, type PlanItem } from '@/lib/admission-planner';
import {
    normalizePlannerCatalogueSlugs, parsePlannerCatalogueResponse, plannerLinkedColleges,
    type PlannerCatalogueCollege, type PlannerCatalogueResponse,
} from '@/lib/planner-catalogue';

const actionClass = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-white px-3 py-2 text-sm font-bold text-navy-700 hover:border-navy-300 hover:bg-navy-50 disabled:cursor-not-allowed disabled:opacity-50';
const addClass = 'inline-flex min-h-11 items-center justify-center rounded-xl bg-navy-700 px-3 py-2 text-sm font-bold text-white hover:bg-navy-900 disabled:cursor-not-allowed disabled:opacity-50';

export type PlannerAddResult = { ok: true } | { ok: false; error: string };

interface ImportProps {
    items: PlanItem[];
    plannerReady: boolean;
    onAdd: (input: PlanInput) => PlannerAddResult;
}

function CatalogueImportCard({
    college,
    items,
    plannerReady,
    onAdd,
}: ImportProps & { college: PlannerCatalogueCollege }) {
    const programmeId = useId();
    const [programme, setProgramme] = useState('');
    const [notice, setNotice] = useState('');
    const input: PlanInput = { college: college.name, programme, targetDate: '', catalogueSlug: college.slug };
    const alreadyAdded = isDuplicatePlan(items, input);
    const full = items.length >= MAX_PLAN_ITEMS;

    return (
        <article className="min-w-0 rounded-xl border border-line bg-white p-3 sm:p-4">
            <h3 className="break-words text-sm font-extrabold text-navy-800">{college.name}</h3>
            {college.location && <p className="mt-1 break-words text-xs text-ink-soft">{college.location}</p>}
            {college.programmes.length > 0 ? (
                <div className="mt-3">
                    <label htmlFor={programmeId} className="mb-1.5 block text-xs font-bold text-ink">Source-linked programme (optional)</label>
                    <select id={programmeId} value={programme} onChange={(event) => { setProgramme(event.target.value); setNotice(''); }}
                        className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2 text-sm text-ink">
                        <option value="">College only — decide programme later</option>
                        {college.programmes.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                </div>
            ) : <p className="mt-3 text-xs leading-relaxed text-ink-soft">No source-linked programme title is recorded here yet. You can add the college and enter a programme manually later.</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <button type="button" className={addClass} disabled={!plannerReady || alreadyAdded || full}
                    aria-label={alreadyAdded ? `${college.name} already in planner` : `Add ${college.name} to planner`}
                    onClick={() => {
                        const result = onAdd(input);
                        setNotice(result.ok ? 'Added as a new plan without a target date.' : result.error);
                    }}>
                    {alreadyAdded ? 'Already in planner' : '+ Add to planner'}
                </button>
                <Link href={`/colleges/${encodeURIComponent(college.slug)}`} className="inline-flex min-h-11 items-center px-2 text-xs font-bold text-navy-700 hover:underline">View profile →</Link>
            </div>
            {full && <p className="mt-1.5 text-xs text-ink-soft">Planner is full. Remove an existing plan to add another.</p>}
            <p role="status" className={notice ? 'mt-2 text-xs font-semibold text-navy-700' : 'sr-only'}>{notice}</p>
        </article>
    );
}

export function PlannerCatalogueImport({
    linkedSlugs,
    invalidLink = false,
    items,
    plannerReady,
    onAdd,
}: ImportProps & { linkedSlugs: string[]; invalidLink?: boolean }) {
    const { slugs, ready } = useComparison();
    const comparisonSlugs = normalizePlannerCatalogueSlugs(slugs);
    const requestRef = useRef<AbortController | null>(null);
    const [review, setReview] = useState<PlannerCatalogueResponse | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [version, setVersion] = useState(0);

    useEffect(() => () => requestRef.current?.abort(), []);

    async function reviewColleges(input: string[]) {
        const requested = normalizePlannerCatalogueSlugs(input);
        if (requested.length === 0) return;
        requestRef.current?.abort();
        const controller = new AbortController();
        requestRef.current = controller;
        setReview(null);
        setError('');
        setLoading(true);
        try {
            const query = new URLSearchParams({ slugs: requested.join(',') });
            // Only public catalogue identifiers leave this browser, and only
            // after the student explicitly asks to review them. No account
            // cookies, planner names, progress, personal dates or notes.
            const response = await fetch(`/api/admission-planner/catalogue?${query.toString()}`, {
                credentials: 'omit',
                referrerPolicy: 'no-referrer',
                cache: 'no-store',
                signal: controller.signal,
            });
            if (!response.ok) throw new Error(response.status === 429 ? 'Too many catalogue requests. Try again shortly.' : 'Catalogue review is temporarily unavailable. Try again shortly.');
            const parsed = parsePlannerCatalogueResponse(await response.json(), requested);
            if (!parsed) throw new Error('The catalogue returned an unexpected response. Try again.');
            if (!controller.signal.aborted) {
                setReview(parsed);
                setVersion((previous) => previous + 1);
            }
        } catch (failure) {
            if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Could not review the catalogue.');
        } finally {
            if (!controller.signal.aborted && requestRef.current === controller) setLoading(false);
        }
    }

    return (
        <section className="rounded-panel border border-navy-100 bg-navy-50 p-4 sm:p-5" aria-labelledby="catalogue-import-heading" aria-busy={loading}>
            <h2 id="catalogue-import-heading" className="text-lg font-extrabold text-navy-800">Bring your catalogue shortlist into the planner</h2>
            <p className="mt-1 text-sm leading-relaxed text-navy-800">
                Review your comparison tray or a college selected from discovery, then choose which plans to add. Existing plans, dates and checklists are never overwritten.
            </p>
            {invalidLink && <p role="status" className="mt-2 text-xs font-semibold text-ink-soft">This catalogue link is not recognised. You can still review your tray or add a college manually.</p>}
            <div className="mt-3 flex flex-wrap items-center gap-2">
                {linkedSlugs.length > 0 && <button type="button" disabled={!plannerReady || loading} className={actionClass} onClick={() => { void reviewColleges(linkedSlugs); }}>
                    {linkedSlugs.length === 1 ? 'Review selected college' : `Review selected colleges (${linkedSlugs.length})`}
                </button>}
                <button type="button" disabled={!plannerReady || !ready || comparisonSlugs.length === 0 || loading} className={actionClass}
                    onClick={() => { void reviewColleges(comparisonSlugs); }}>
                    Review comparison tray{ready ? ` (${comparisonSlugs.length})` : ''}
                </button>
                <Link href="/college-match" className={actionClass}>Find my college match</Link>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-navy-700">Review sends only public college identifiers to the catalogue. Your private browser plan is not uploaded.</p>

            {loading && <p role="status" className="mt-3 text-sm font-semibold text-navy-800">Reviewing published colleges…</p>}
            {error && <p role="alert" className="mt-3 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm font-semibold text-orange-700">{error}</p>}
            {review && (
                <div className="mt-4 space-y-3">
                    {review.missingCount > 0 && <p role="status" className="rounded-lg bg-white p-2 text-xs font-semibold text-ink-soft">{review.missingCount} selection{review.missingCount === 1 ? ' is' : 's are'} unavailable in the published catalogue. No names or dates have been guessed.</p>}
                    {review.colleges.length === 0 ? <p className="text-sm font-semibold text-navy-800">No published colleges are available to import. You can still enter a personal plan manually.</p> : (
                        <>
                            <p className="text-xs leading-relaxed text-navy-800">Programme titles are shown only when a source-linked active association is recorded. Verify current admissions and programme availability with the institution. Personal target dates remain blank until you enter one.</p>
                            <div className="grid gap-3 sm:grid-cols-2">
                                {review.colleges.map((college) => (
                                    <CatalogueImportCard key={`${version}:${college.slug}`} college={college} items={items} plannerReady={plannerReady} onAdd={onAdd} />
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}
        </section>
    );
}

/** The static planner shell can remain server-rendered; only this small
 * browser import panel reads the optional discovery query. */
export function PlannerCatalogueImportFromLocation(props: ImportProps) {
    const params = useSearchParams();
    const raw = params?.getAll('college') ?? [];
    const linkedSlugs = plannerLinkedColleges(raw);
    return <PlannerCatalogueImport {...props} linkedSlugs={linkedSlugs ?? []} invalidLink={linkedSlugs === null} />;
}
