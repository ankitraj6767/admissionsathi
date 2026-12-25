'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { useComparison } from '@/hooks/use-comparison';
import {
    BUDGET_STATUS_LABELS, collegeMatchHref, directoryHrefFromMatch, MATCH_PAGE_SIZE,
    matchPreferenceLabels,
    type MatchOptions, type MatchPreferences, type MatchResults,
} from '@/lib/college-match';
import { formatCompactINR } from '@/lib/utils';
import { plannerCatalogueHref } from '@/lib/planner-catalogue';

const BUDGET_STYLES = {
    within: 'bg-green-50 text-ink',
    partial: 'bg-orange-50 text-orange-700',
    unknown: 'bg-muted text-ink-soft',
    above: 'bg-red-50 text-red-alert',
    'no-target': 'bg-muted text-ink-soft',
} as const;

export function CollegeMatchResults({
    result,
    preferences,
    options,
}: {
    result: MatchResults;
    preferences: MatchPreferences;
    options: MatchOptions;
}) {
    const { slugs, ready, add, remove, max } = useComparison();
    const [notice, setNotice] = useState('');
    const labels = matchPreferenceLabels(preferences, options);
    const withBudget = preferences.annualBudget !== null;
    const first = result.total > 0 && result.colleges.length > 0 ? (result.page - 1) * MATCH_PAGE_SIZE + 1 : null;
    const last = first === null ? null : first + result.colleges.length - 1;
    const compareHref = `/compare-colleges?colleges=${slugs.map(encodeURIComponent).join(',')}`;

    function toggleCollege(slug: string, name: string) {
        if (slugs.includes(slug)) {
            remove(slug);
            setNotice(`${name} removed from comparison tray.`);
        } else {
            const response = add(slug);
            setNotice(response.ok ? `${name} added to comparison tray.` : response.error);
        }
    }

    return (
        <section id="match-results" aria-labelledby="match-results-heading" tabIndex={-1} className="scroll-mt-24 space-y-4">
            <div className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="text-xs font-bold uppercase tracking-wider text-navy-600">Catalogue matches</p>
                        <h2 id="match-results-heading" className="mt-1 text-xl font-extrabold text-navy-800 sm:text-2xl">
                            {result.total.toLocaleString('en-IN')} {result.total === 1 ? 'college matches' : 'colleges match'} your catalogue preferences
                        </h2>
                        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-ink-soft">
                            {withBudget
                                ? 'Ordered by recorded budget evidence: within target, overlapping range, unknown fees, then above target. Each group is alphabetical.'
                                : 'Alphabetical results based on your selected discipline, location and ownership.'}
                        </p>
                    </div>
                    <div className="flex flex-wrap gap-2"><Button asChild variant="navy" size="md"><a href="#match-preferences">Edit preferences</a></Button><Button asChild variant="outlineNavy" size="md"><Link href={directoryHrefFromMatch(preferences)}>Open full college directory</Link></Button></div>
                </div>
                <ul aria-label="Applied catalogue preferences" className="mt-3 flex flex-wrap gap-2">
                    {(labels.length ? labels : ['All published disciplines and locations']).map((label) => (
                        <li key={label} className="rounded-full border border-navy-100 bg-navy-50 px-3 py-1.5 text-xs font-semibold text-navy-800">{label}</li>
                    ))}
                    {withBudget && <li className="rounded-full border border-orange-100 bg-orange-50 px-3 py-1.5 text-xs font-semibold text-orange-700">Annual tuition target: {formatCompactINR(preferences.annualBudget)}</li>}
                </ul>
                <p className="mt-4 rounded-xl border border-line bg-muted p-3 text-xs leading-relaxed text-ink-soft sm:text-sm">
                    This is a shortlist from published catalogue attributes, not a university recommendation, admission probability, eligibility check or cross-category ranking.
                    A discipline association is not proof of a specific programme. Fee evidence is considered only when an editor has recorded explicit annual fee verification
                    and a complete INR range. Verify all fees, deadlines, programmes and requirements with the institution’s official admission portal.
                    {withBudget && ' Unknown fees are never treated as zero, and the budget preference does not exclude them.'}
                </p>
            </div>

            <div className="rounded-panel border border-navy-100 bg-navy-50 p-4 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
                <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-extrabold text-navy-800">Your comparison tray · {ready ? slugs.length : 0}/{max}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-navy-700">Choose colleges below or from the directory. The tray is saved in this browser, across pages.</p>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 sm:mt-0">
                    {slugs.length > 0 ? <Button asChild variant="navy" size="md"><Link href={compareHref}>Compare selected ({slugs.length})</Link></Button>
                        : <Button type="button" variant="navy" size="md" disabled>Compare selected</Button>}
                    <Button asChild variant="outlineNavy" size="md"><Link href="/admission-planner">Open admission planner</Link></Button>
                </div>
                <p role="status" aria-live="polite" className={notice ? 'mt-2 w-full text-xs font-medium text-navy-800' : 'sr-only'}>{notice}</p>
            </div>

            {result.colleges.length === 0 ? (
                <div className="rounded-panel border border-dashed border-navy-200 bg-white p-6 text-center sm:p-8">
                    <h3 className="text-lg font-extrabold text-navy-800">
                        {result.total > 0 ? 'No colleges on this page' : 'No published colleges match these preferences'}
                    </h3>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
                        {result.total > 0 ? 'Return to the first results page to continue.' : 'Try a wider location, another discipline or any ownership type. We have not added illustrative colleges to fill the gap.'}
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2">
                        {result.total > 0
                            ? <Button asChild variant="navy"><Link href={collegeMatchHref(preferences)}>First results page</Link></Button>
                            : <Button asChild variant="navy"><Link href="/college-match">Start a new match</Link></Button>}
                        <Button asChild variant="outline"><Link href={directoryHrefFromMatch(preferences)}>Browse directory</Link></Button>
                    </div>
                </div>
            ) : (
                <>
                    <p className="text-sm font-semibold text-ink-soft">Showing {first}–{last} of {result.total.toLocaleString('en-IN')}</p>
                    <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                        {result.colleges.map((college) => {
                            const selected = slugs.includes(college.slug);
                            const status = college.budgetStatus;
                            const verifiedFees = college.annualFee;
                            return (
                                <article key={college.slug} className="flex min-w-0 flex-col rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
                                    <p className="text-xs font-bold uppercase tracking-wider text-navy-600">Published institution</p>
                                    <h3 className="mt-1 break-words text-lg font-extrabold leading-snug text-navy-800">
                                        <Link href={`/colleges/${encodeURIComponent(college.slug)}`} className="hover:underline">{college.name}</Link>
                                    </h3>
                                    <p className="mt-1 break-words text-sm text-ink-soft">{[college.city, college.state, college.ownership].filter(Boolean).join(' · ')}</p>
                                    <div className="mt-4 rounded-xl border border-line p-3">
                                        <h4 className="text-xs font-extrabold uppercase tracking-wider text-navy-800">Why this entry appears</h4>
                                        <ul className="mt-2 space-y-1.5 text-sm text-ink">
                                            {labels.length > 0 ? labels.map((label) => (
                                                <li key={label} className="flex gap-2"><span aria-hidden="true" className="font-bold text-navy-700">✓</span><span className="min-w-0 break-words">{label}</span></li>
                                            )) : <li>Present in our published catalogue.</li>}
                                        </ul>
                                    </div>
                                    <div className="mt-3 rounded-xl bg-muted p-3">
                                        {withBudget && <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${BUDGET_STYLES[status]}`}>{BUDGET_STATUS_LABELS[status]}</span>}
                                        <p className="mt-2 text-sm font-bold text-ink">
                                            {verifiedFees
                                                ? `${formatCompactINR(verifiedFees.min)}${verifiedFees.min !== verifiedFees.max ? ` – ${formatCompactINR(verifiedFees.max)}` : ''} / year`
                                                : 'Annual tuition not verified'}
                                        </p>
                                        <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                                            {verifiedFees ? 'Recorded institution-wide tuition range. Your programme may differ.' : 'No complete explicitly verified annual fee range is recorded. Confirm with the institution.'}
                                        </p>
                                    </div>
                                    <details className="mt-3 min-w-0 rounded-xl border border-line px-3">
                                        <summary className="min-h-11 cursor-pointer py-3 text-xs font-semibold text-navy-700">Catalogue source note</summary>
                                        <p className="pb-3 break-words text-xs leading-relaxed text-ink-soft">{college.sourceNote ?? 'No source note has been recorded for this published entry.'}</p>
                                    </details>
                                    <div className="mt-auto flex flex-wrap gap-2 pt-4">
                                        <Button asChild variant="outline" size="md"><Link href={`/colleges/${encodeURIComponent(college.slug)}`}>View profile</Link></Button>
                                        <Button type="button" variant={selected ? 'navy' : 'outlineNavy'} size="md"
                                            aria-pressed={selected} aria-label={selected ? `Remove ${college.name} from comparison` : `Add ${college.name} to comparison`}
                                            disabled={!ready || (!selected && slugs.length >= max)}
                                            onClick={() => toggleCollege(college.slug, college.name)}>
                                            {selected ? 'Selected ✓' : '+ Compare'}
                                        </Button>
                                        <Button asChild variant="outlineNavy" size="md">
                                            <Link href={plannerCatalogueHref(college.slug)} aria-label={`Plan an application for ${college.name}`}>Plan application</Link>
                                        </Button>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                    {result.totalPages > 1 && (
                        <nav aria-label="College match result pages" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white p-3">
                            {result.page > 1
                                ? <Button asChild variant="outline" size="md"><Link href={collegeMatchHref(preferences, result.page - 1)} rel="prev">← Previous</Link></Button>
                                : <Button type="button" variant="outline" size="md" disabled>← Previous</Button>}
                            <p className="text-sm font-semibold text-ink-soft">Page {result.page} of {result.totalPages}</p>
                            {result.page < result.totalPages
                                ? <Button asChild variant="outline" size="md"><Link href={collegeMatchHref(preferences, result.page + 1)} rel="next">Next →</Link></Button>
                                : <Button type="button" variant="outline" size="md" disabled>Next →</Button>}
                            {result.capped && <p className="w-full text-xs text-ink-soft">Refine the preferences to browse beyond the current pagination limit.</p>}
                        </nav>
                    )}
                </>
            )}
        </section>
    );
}
