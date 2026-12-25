'use client';

import { useState } from 'react';
import { formatAdmissionDate } from '@/lib/admission-calendar';
import {
    DEFAULT_FINDER_FILTERS, FINDER_FOCI, FINDER_LEVELS, FINDER_WINDOW_LABELS, filterReviewedScholarships,
    finderWindowStatus, type FinderFilters, type ReviewedScholarship, type ScholarshipFinderData,
} from '@/lib/scholarship-finder';

const field = 'mt-1 min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 py-2 text-sm text-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
const outside = 'inline-flex min-h-11 items-center break-words font-bold text-navy-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2';

function OfficialLink({ href, children }: { href: string; children: React.ReactNode }) {
    return <a href={href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className={outside}>{children}<span className="sr-only"> (opens official website in new tab)</span></a>;
}

function Opportunity({ scheme, now, data }: { scheme: ReviewedScholarship; now: number; data: ScholarshipFinderData }) {
    const status = finderWindowStatus(scheme, now);
    return <article className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-[1_1_220px]">
                <p className="text-xs font-bold uppercase tracking-wide text-navy-600">{scheme.provider}</p>
                <h3 className="mt-1 break-words text-xl font-extrabold leading-snug text-navy-900">{scheme.name}</h3>
            </div>
            <span className={'rounded-full px-3 py-1.5 text-xs font-bold ' + (status === 'within' ? 'bg-green-50 text-green-900' : 'bg-muted text-ink-soft')}>{FINDER_WINDOW_LABELS[status]}</span>
        </div>
        <ul aria-label="Documented scheme focus" className="mt-3 flex flex-wrap gap-2 text-xs font-medium text-navy-800">
            {[...scheme.targetLevels, ...scheme.foci.map(id => FINDER_FOCI.find(item => item.id === id)?.label ?? id), ...(scheme.region ? ['North Eastern Region'] : []), ...scheme.tracks].map(tag => <li key={tag} className="rounded-full border border-line bg-navy-50/40 px-3 py-1.5">{tag}</li>)}
        </ul>
        <div className="mt-4 grid gap-3 rounded-xl border border-line bg-muted/30 p-3 sm:grid-cols-2">
            <div><p className="text-xs font-semibold text-ink-soft">Reported benefit</p><p className="mt-1 font-bold text-navy-900">{scheme.amountNote}</p><p className="mt-1 text-xs text-ink-soft">Subject to the scheme conditions and award process.</p></div>
            <div><p className="text-xs font-semibold text-ink-soft">Listed student window (India)</p><p className="mt-1 text-sm font-bold text-navy-900"><time dateTime={scheme.opening}>{formatAdmissionDate(scheme.opening)}</time> to <time dateTime={scheme.deadline}>{formatAdmissionDate(scheme.deadline)}</time></p><p className="mt-1 text-xs text-ink-soft">Date-only source; no closing time is stated here.</p></div>
        </div>
        {scheme.deadlineContext && <p className="mt-3 rounded-xl border border-line p-3 text-sm text-ink-soft">{scheme.deadlineContext}</p>}
        {scheme.guidelineGap && <aside className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-relaxed text-amber-950"><strong>Current-rule verification needed: </strong>{scheme.guidelineGap}</aside>}
        <div className="mt-4">
            <h4 className="font-extrabold text-navy-900">Requirements to verify yourself</h4>
            <p className="mt-1 text-xs text-ink-soft">Reviewed summary; the issuer’s complete and current rules control.</p>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">{scheme.eligibility.map(text => <li key={text}>{text}</li>)}</ul>
        </div>
        <details className="mt-4 rounded-xl border border-line p-3">
            <summary className="cursor-pointer font-bold text-navy-800">Benefit details</summary>
            <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">{scheme.benefits.map(text => <li key={text}>{text}</li>)}</ul>
        </details>
        <div className="mt-4 rounded-xl border border-line p-3">
            <p className="text-sm font-bold text-navy-900">Check the issuer before applying</p>
            <ul className="mt-1 space-y-1 text-sm">
                {scheme.sources.map((source, index) => <li key={source}><OfficialLink href={source}>Read official guideline{scheme.sources.length > 1 ? ' ' + (index + 1) : ''}</OfficialLink></li>)}
                <li><OfficialLink href={scheme.calendarSource}>Verify latest scholarship calendar</OfficialLink></li>
                <li><OfficialLink href={data.applicationPortal}>Open National Scholarship Portal for students</OfficialLink></li>
            </ul>
        </div>
    </article>;
}

export function ScholarshipFinderBoard({ data, initialNow }: { data: ScholarshipFinderData; initialNow: number }) {
    const [filters, setFilters] = useState<FinderFilters>(DEFAULT_FINDER_FILTERS);
    const rows = filterReviewedScholarships(data.schemes, filters, initialNow);
    return <div className="space-y-5">
        <section aria-labelledby="scholarship-finder-filters" className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5">
            <h2 id="scholarship-finder-filters" className="text-lg font-extrabold text-navy-900">Browse documented scholarship features</h2>
            <p className="mt-1 text-sm text-ink-soft">Filter the reviewed scheme list, not your personal eligibility. You do not need to enter income, identity, documents or any other personal information.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <label className="min-w-0 text-sm font-bold text-navy-800">Study stage
                    <select className={field} value={filters.stage} onChange={event => setFilters({ ...filters, stage: event.target.value as FinderFilters['stage'] })}><option value="all">All stages</option>{FINDER_LEVELS.map(level => <option key={level} value={level}>{level}</option>)}</select>
                </label>
                <label className="min-w-0 text-sm font-bold text-navy-800">Scheme focus
                    <select className={field} value={filters.focus} onChange={event => setFilters({ ...filters, focus: event.target.value as FinderFilters['focus'] })}><option value="all">All scheme focuses</option>{FINDER_FOCI.map(focus => <option key={focus.id} value={focus.id}>{focus.label}</option>)}</select>
                </label>
                <label className="min-w-0 text-sm font-bold text-navy-800">Documented region
                    <select className={field} value={filters.region} onChange={event => setFilters({ ...filters, region: event.target.value as FinderFilters['region'] })}><option value="all">All reviewed schemes</option><option value="north-east">North Eastern Region-specific scheme</option></select>
                </label>
                <label className="min-w-0 text-sm font-bold text-navy-800">Listed date status
                    <select className={field} value={filters.window} onChange={event => setFilters({ ...filters, window: event.target.value as FinderFilters['window'] })}><option value="all">All listed windows</option><option value="within">Within listed dates</option><option value="upcoming">Before listed opening</option><option value="past">Past listed closing date</option></select>
                </label>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p role="status" className="text-sm font-bold text-navy-800">{rows.length} of {data.schemes.length} reviewed schemes shown</p>
                <button type="button" onClick={() => setFilters(DEFAULT_FINDER_FILTERS)} className="min-h-11 rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold text-navy-800 hover:bg-navy-50">Reset filters</button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">Filter choices stay in this page’s temporary memory. They are not saved, sent to the server, attached to analytics or added to your profile. A general scheme without a focus tag can still have important category, region or institution restrictions; review its rules.</p>
        </section>
        {rows.length ? <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">{rows.map(scheme => <Opportunity key={scheme.slug} scheme={scheme} now={initialNow} data={data} />)}</div> : <div className="rounded-panel border border-dashed border-line bg-white p-6 text-center">
            <h3 className="font-extrabold text-navy-900">No reviewed schemes in this filter combination</h3>
            <p className="mt-2 text-sm text-ink-soft">This does not mean you cannot receive funding. Reset filters, check the official portal, and ask your institution about other scholarships.</p>
            <button type="button" className="mt-3 min-h-11 rounded-xl bg-navy-800 px-4 text-sm font-bold text-white" onClick={() => setFilters(DEFAULT_FINDER_FILTERS)}>Show all reviewed schemes</button>
        </div>}
    </div>;
}
