'use client';

import { useState } from 'react';
import { ArrowRight, GitCompare, MapPin, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { useComparison } from '@/hooks/use-comparison';
import {
    BUDGET_STATUS_LABELS, directoryHrefFromMatch, MATCH_PAGE_SIZE, matchPreferenceLabels,
    type MatchCollege, type MatchOptions, type MatchPreferences, type MatchResults,
} from '@/lib/college-match';
import { plannerCatalogueHref, plannerCatalogueSelectionHref } from '@/lib/planner-catalogue';
import {
    BUDGET_GROUP_DESCRIPTIONS, broadenMatchChoices, exactAnnualRupees, matchGroupLabel,
    matchPageGroups, matchResultsHref, validateMatchCollegeFee, verifiedFeeSourceHref,
} from '@/lib/college-match-presentation';

const BUDGET_STYLES = {
    within:'bg-green-50 text-green', partial:'bg-orange-50 text-orange-700', unknown:'bg-muted text-ink-soft',
    above:'bg-red-50 text-red-alert', 'no-target':'bg-muted text-ink-soft',
} as const;
const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
const softAction = `inline-flex min-h-11 min-w-0 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-center text-sm font-bold text-navy-700 hover:bg-navy-50 ${focus}`;

function MatchCollegeCard({ college, labels, withBudget, selected, canSelect, onToggle }: {
    college: MatchCollege; labels: string[]; withBudget: boolean; selected: boolean; canSelect: boolean; onToggle: () => void;
}) {
    const base = `/colleges/${encodeURIComponent(college.slug)}`;
    const fee = college.annualFee;
    const feeSource = verifiedFeeSourceHref(college);
    return (
        <article className="flex h-full min-w-0 flex-col rounded-2xl border border-line bg-white p-4 shadow-card">
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-navy-600">Published institution</span>
                {withBudget && <span className={`max-w-full break-words rounded-full px-2.5 py-1 text-[11px] font-bold ${BUDGET_STYLES[college.budgetStatus]}`}>{BUDGET_STATUS_LABELS[college.budgetStatus]}</span>}
            </div>
            <h4 className="mt-2 break-words text-lg font-extrabold leading-snug text-navy-900 [overflow-wrap:anywhere]">
                <Link href={base} className={`rounded-sm hover:underline ${focus}`}>{college.name}</Link>
            </h4>
            <dl className="mt-3 grid min-w-0 grid-cols-2 gap-2.5 rounded-xl bg-muted/50 p-3">
                <div className="min-w-0"><dt className="flex items-center gap-1 text-xs font-semibold text-ink-soft"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden /> City</dt>
                    <dd className="mt-0.5 break-words text-sm font-bold text-ink">{college.city?.trim() || 'Not recorded'}</dd></div>
                <div className="min-w-0"><dt className="text-xs font-semibold text-ink-soft">State</dt>
                    <dd className="mt-0.5 break-words text-sm font-bold text-ink">{college.state?.trim() || 'Not recorded'}</dd></div>
                <div className="col-span-2 min-w-0"><dt className="text-xs font-semibold text-ink-soft">Ownership</dt>
                    <dd className="mt-0.5 break-words text-sm font-bold text-ink">{college.ownership?.trim() || 'Not recorded'}</dd></div>
            </dl>
            <div className="mt-3 rounded-xl border border-navy-100 bg-navy-50/40 p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Recorded annual tuition</p>
                <p className="mt-1 break-words text-lg font-extrabold text-navy-900 [overflow-wrap:anywhere]">
                    {fee ? `${exactAnnualRupees(fee.min)}${fee.min !== fee.max ? ` – ${exactAnnualRupees(fee.max)}` : ''} / year` : 'Annual tuition not verified'}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                    {fee ? 'Editor-recorded annual tuition range, not a current fee quote. Programme amounts and additional costs may differ.' : 'No complete explicitly verified annual tuition range is recorded. This is not a zero fee.'}
                </p>
                <div className="mt-1 flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-xs">
                    <Link href={base+'/fees'} className={`inline-flex min-h-11 items-center rounded-lg font-bold text-navy-700 underline ${focus}`}>Explore fee details</Link>
                    {feeSource && <SafeLink href={feeSource} className="inline-flex min-h-11 min-w-0 items-center break-words font-bold text-navy-700 underline">Recorded annual fee source</SafeLink>}
                </div>
            </div>
            <details className="mt-3 min-w-0 rounded-xl border border-line px-3">
                <summary className={`min-h-11 cursor-pointer py-3 text-sm font-bold text-navy-700 ${focus}`}>Why this entry appears</summary>
                <ul className="pb-3 text-xs leading-relaxed text-ink-soft">
                    {labels.length ? labels.map((label) => <li key={label} className="break-words">• {label}</li>) : <li>Present in the published catalogue.</li>}
                </ul>
            </details>
            <details className="mt-2 min-w-0 rounded-xl border border-line px-3">
                <summary className={`min-h-11 cursor-pointer py-3 text-sm font-bold text-navy-700 ${focus}`}>Catalogue source note {college.sourceNote ? '' : '(not recorded)'}</summary>
                <p className="pb-3 break-words text-xs leading-relaxed text-ink-soft [overflow-wrap:anywhere]">{college.sourceNote ?? 'No source note has been recorded for this published entry.'}</p>
            </details>
            <div className="mt-auto grid min-w-0 grid-cols-2 gap-2 pt-4">
                <Button asChild variant="navy" size="md" className="min-w-0 whitespace-normal px-2 text-xs sm:text-sm"><Link href={base}>View profile <ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>
                <Button type="button" variant={selected ? 'navy' : 'outlineNavy'} size="md"
                    className="min-w-0 whitespace-normal px-2 text-xs sm:text-sm"
                    aria-pressed={selected} aria-label={selected ? `Remove ${college.name} from comparison` : `Add ${college.name} to comparison`}
                    disabled={!canSelect} onClick={onToggle}><GitCompare className="h-4 w-4" aria-hidden />{selected ? 'Selected ✓' : 'Compare'}</Button>
                <Button asChild variant="outline" size="md" className="col-span-2 min-w-0 whitespace-normal px-2 text-sm">
                    <Link href={plannerCatalogueHref(college.slug)} aria-label={`Plan an application for ${college.name}`}>Plan application</Link>
                </Button>
            </div>
        </article>
    );
}

export function CollegeMatchResults({ result, preferences, options }: {
    result: MatchResults; preferences: MatchPreferences; options: MatchOptions;
}) {
    const { slugs, ready, add, remove, max } = useComparison();
    const [notice, setNotice] = useState('');
    const labels = matchPreferenceLabels(preferences, options);
    const withBudget = preferences.annualBudget !== null;
    const first = result.colleges.length ? (result.page - 1) * MATCH_PAGE_SIZE + 1 : null;
    const last = first === null ? null : first + result.colleges.length - 1;
    const compareHref = `/compare-colleges?colleges=${slugs.map(encodeURIComponent).join(',')}`;
    const groups = matchPageGroups(result.colleges.map(college => validateMatchCollegeFee(college, preferences.annualBudget)), withBudget);
    const widen = broadenMatchChoices(preferences);
    const selectedName = (slug: string) => result.colleges.find((college) => college.slug === slug)?.name;
    function toggleCollege(slug: string, name: string) {
        if (slugs.includes(slug)) { remove(slug); setNotice(`${name} removed from comparison tray.`); }
        else { const response = add(slug); setNotice(response.ok ? `${name} added to comparison tray.` : response.error); }
    }

    return (
        <section id="match-results" aria-labelledby="match-results-heading" tabIndex={-1} className="min-w-0 scroll-mt-28 space-y-4 outline-none">
            <div className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold uppercase tracking-wide text-navy-600">Applied catalogue preferences</p>
                        <h2 id="match-results-heading" className="mt-1 text-xl font-extrabold text-navy-900 sm:text-2xl">
                            {result.total.toLocaleString('en-IN')} {result.total === 1 ? 'college matches' : 'colleges match'} your preferences
                        </h2>
                        <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
                            {withBudget ? 'Ordered by recorded budget evidence, then alphabetically within each group. Unknown and above-target fees remain visible.' : 'Alphabetical results based on your selected discipline, location and ownership.'}
                        </p>
                    </div>
                    <div className="flex min-w-0 flex-wrap gap-2">
                        <a href="#match-preferences" className={softAction}>Edit preferences</a>
                        <Link href={directoryHrefFromMatch(preferences)} className={softAction}>Open college directory</Link>
                    </div>
                </div>
                <ul aria-label="Applied catalogue preferences" className="mt-3 flex min-w-0 flex-wrap gap-2">
                    {(labels.length ? labels : ['All published disciplines and locations']).map((label) => <li key={label} className="max-w-full break-words rounded-full border border-navy-100 bg-navy-50 px-3 py-1.5 text-xs font-semibold text-navy-800">{label}</li>)}
                    <li className="max-w-full break-words rounded-full border border-orange-100 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-800">{withBudget ? 'Annual tuition target: '+exactAnnualRupees(preferences.annualBudget!) : 'No budget target'}</li>
                </ul>
                <p className="mt-4 rounded-xl border border-line bg-muted/60 p-3 text-xs leading-relaxed text-ink-soft sm:text-sm">
                    This is a shortlist from published catalogue attributes, not an admission recommendation, eligibility check or probability score. Discipline associations do not establish programme availability. Fee ranges require an explicit annual tuition source recorded by an editor; check programme-specific costs, dates and requirements with the institution.
                </p>
            </div>

            <div className="rounded-panel border border-navy-100 bg-navy-50 p-4">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                        <h3 className="text-sm font-extrabold text-navy-900">Your comparison tray · {ready ? `${slugs.length}/${max}` : 'Loading…'}</h3>
                        <p className="mt-1 text-xs leading-relaxed text-navy-700">Only selected public college links are kept in your browser tray, across pages. {ready && slugs.length >= max ? 'Remove one before adding another.' : 'Choose colleges to compare or plan.'}</p>
                    </div>
                    <div className="flex min-w-0 flex-wrap gap-2">
                        {ready && slugs.length > 0 ? <>
                            <Button asChild variant="navy" size="md" className="min-w-0 whitespace-normal px-3 text-sm"><Link href={compareHref}>Compare selected ({slugs.length})</Link></Button>
                            <Button asChild variant="outlineNavy" size="md" className="min-w-0 whitespace-normal px-3 text-sm"><Link href={plannerCatalogueSelectionHref(slugs)}>Plan selected ({slugs.length})</Link></Button>
                        </> : <>
                            <Button type="button" variant="navy" size="md" disabled>Compare selected</Button>
                            <Button asChild variant="outlineNavy" size="md"><Link href="/admission-planner">Open admission planner</Link></Button>
                        </>}
                    </div>
                </div>
                {ready && slugs.length > 0 && <ul aria-label="Selected colleges" className="mt-3 flex min-w-0 flex-wrap gap-2">
                    {slugs.map((slug) => {
                        const name = selectedName(slug);
                        return <li key={slug} className="flex min-h-11 min-w-0 max-w-full items-center gap-1 rounded-xl border border-line bg-white pl-3 text-sm text-ink">
                            <span className="min-w-0 break-words py-2 [overflow-wrap:anywhere]">{name ?? slug}{!name && <span className="block text-[10px] text-ink-soft">Saved from another page</span>}</span>
                            <button type="button" aria-label={`Remove ${name ?? slug} from tray`} onClick={() => toggleCollege(slug, name ?? slug)}
                                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-soft hover:bg-muted hover:text-red-alert ${focus}`}><X className="h-4 w-4" aria-hidden /></button>
                        </li>;
                    })}
                </ul>}
                <p role="status" aria-live="polite" className={notice ? 'mt-2 break-words text-xs font-medium text-navy-800' : 'sr-only'}>{notice}</p>
            </div>

            {result.colleges.length === 0 ? (
                <div className="rounded-panel border border-dashed border-navy-200 bg-white p-5 text-center sm:p-8">
                    <h3 className="text-lg font-extrabold text-navy-900">{result.total > 0 ? 'No colleges on this page' : 'No published colleges match these preferences'}</h3>
                    <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-soft">
                        {result.total > 0 ? 'The catalogue may have changed. Return to the first results page.'
                            : widen.length ? 'Try widening one catalogue filter at a time. The budget target does not exclude any institutions.'
                            : 'No published college records are available for this search right now. Browse the directory or start again later.'}
                    </p>
                    <div className="mt-4 flex min-w-0 flex-wrap justify-center gap-2">
                        {result.total > 0 ? <Link href={matchResultsHref(preferences)} className={softAction}>First results page</Link> : <>
                            {widen.map((choice) => <Link key={choice.href} href={choice.href} className={softAction}>{choice.label}</Link>)}
                            <a href="#match-preferences" className={softAction}>Edit preferences</a>
                            <Link href="/college-match" className={softAction}>Start a new match</Link>
                        </>}
                        <Link href={directoryHrefFromMatch(preferences)} className={softAction}>Browse directory</Link>
                    </div>
                </div>
            ) : (
                <>
                    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-ink-soft">Showing {first}–{last} of {result.total.toLocaleString('en-IN')}</p>
                        {withBudget && groups.length > 1 && <p className="text-xs text-ink-soft">Budget group counts are for this page only.</p>}
                    </div>
                    {withBudget && groups.length > 1 && <nav aria-label="Budget groups on this page" className="flex min-w-0 flex-wrap gap-2">
                        {groups.map((group, index) => <a key={index} href={`#match-budget-group-${index}`} className={softAction}>{matchGroupLabel(group.status)} ({group.colleges.length})</a>)}
                    </nav>}
                    {groups.map((group, index) => (
                        <section key={index} id={`match-budget-group-${index}`} aria-labelledby={`match-budget-heading-${index}`} className="min-w-0 scroll-mt-28 space-y-3">
                            <div className="min-w-0 rounded-xl border border-line bg-white p-3">
                                <h3 id={`match-budget-heading-${index}`} className="break-words text-base font-extrabold text-navy-900">{matchGroupLabel(group.status)} <span className="text-xs font-semibold text-ink-soft">· {group.colleges.length} on this page</span></h3>
                                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{BUDGET_GROUP_DESCRIPTIONS[group.status]}</p>
                            </div>
                            <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                                {group.colleges.map((college) => <MatchCollegeCard key={college.slug}
                                    college={college} labels={labels} withBudget={withBudget} selected={slugs.includes(college.slug)}
                                    canSelect={ready && (slugs.includes(college.slug) || slugs.length < max)} onToggle={() => toggleCollege(college.slug,college.name)} />)}
                            </div>
                        </section>
                    ))}
                    {result.totalPages > 1 && (
                        <nav aria-label="College match result pages" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-3">
                            {result.page > 1 ? <Link href={matchResultsHref(preferences,result.page-1)} rel="prev" className={softAction}>← Previous</Link>
                                : <Button type="button" variant="outline" size="md" disabled>← Previous</Button>}
                            <p className="text-sm font-semibold text-ink-soft">Page {result.page} of {result.totalPages}</p>
                            {result.page < result.totalPages ? <Link href={matchResultsHref(preferences,result.page+1)} rel="next" className={softAction}>Next →</Link>
                                : <Button type="button" variant="outline" size="md" disabled>Next →</Button>}
                            {result.capped && <p className="w-full text-xs text-ink-soft">Refine preferences to browse beyond the current pagination limit.</p>}
                        </nav>
                    )}
                </>
            )}
        </section>
    );
}
