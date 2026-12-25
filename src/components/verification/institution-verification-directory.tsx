'use client';

import { useState } from 'react';
import { ArrowUpRight, CheckCircle2, Filter, ShieldCheck } from 'lucide-react';
import { VERIFICATION_CHECKLIST, VERIFICATION_FIELDS, VERIFICATION_MODES, type VerificationAuthority, type VerificationField, type VerificationMode } from '@/config/institution-verification';
import { DEFAULT_VERIFICATION_FILTERS, toggleVerificationStep, verificationAuthorities, type VerificationFilters } from '@/lib/institution-verification';

const controlClass = 'mt-1.5 min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-100';
const sourceClass = 'inline-flex min-h-11 items-center gap-1 break-words text-sm font-bold text-navy-700 underline underline-offset-4 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2';
const KIND_LABEL = {
    recognition: 'Recognition reference',
    approval: 'Approval reference',
    accreditation: 'Accreditation reference',
    'official-notices': 'Regulatory notices',
};

function AuthorityCard({ authority }: { authority: VerificationAuthority }) {
    return (
        <article aria-labelledby={'verify-' + authority.id} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-navy-50 px-2.5 py-1 text-xs font-extrabold text-navy-800">{authority.shortName}</span>
                <span className="text-xs font-semibold text-ink-soft">{KIND_LABEL[authority.kind]}</span>
                {authority.status === 'information-only' ? <span className="rounded-full bg-orange-50 px-2 py-1 text-[11px] font-bold text-orange-800">Information only</span> : null}
            </div>
            <h3 id={'verify-' + authority.id} className="mt-3 break-words text-lg font-extrabold leading-snug text-ink">{authority.title}</h3>
            <p className="mt-2 text-sm font-medium leading-relaxed text-ink-soft">{authority.scope}</p>
            <div className="mt-4">
                <h4 className="text-xs font-extrabold uppercase tracking-wide text-ink">What to check</h4>
                <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">
                    {authority.checks.map((check) => <li key={check}>{check}</li>)}
                </ol>
            </div>
            <aside className="my-4 rounded-xl border border-line bg-muted/35 p-3 text-sm leading-relaxed text-ink-soft"><strong className="text-ink">Important: </strong>{authority.caution}</aside>
            <div className="mt-auto border-t border-line pt-3">
                <a href={authority.primary.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-3 py-2 text-sm font-bold text-white hover:bg-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2">
                    {authority.primary.label} <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only"> (opens in new tab)</span>
                </a>
                {authority.supporting?.length ? (
                    <ul className="mt-1">
                        {authority.supporting.map((link) => (
                            <li key={link.url}>
                                <a href={link.url} target="_blank" rel="noopener noreferrer" className={sourceClass}>{link.label} <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /><span className="sr-only"> (opens in new tab)</span></a>
                            </li>
                        ))}
                    </ul>
                ) : null}
            </div>
        </article>
    );
}

export function InstitutionVerificationDirectory() {
    const [filters, setFilters] = useState<VerificationFilters>(DEFAULT_VERIFICATION_FILTERS);
    const [steps, setSteps] = useState<string[]>([]);
    const authorities = verificationAuthorities(filters);

    return (
        <div className="space-y-5">
            <section aria-labelledby="verification-filter-heading" className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6">
                <div className="flex items-center gap-2">
                    <Filter className="h-5 w-5 text-navy-700" aria-hidden="true" />
                    <h2 id="verification-filter-heading" className="text-lg font-extrabold text-ink">Find the relevant official authorities</h2>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">Use filters as a starting point. More than one authority may apply; this tool does not determine your institution’s regulatory requirements.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <label>
                        <span className="block text-xs font-bold uppercase tracking-wide text-ink-soft">Programme area</span>
                        <select value={filters.field} onChange={(event) => setFilters((current) => ({ ...current, field: event.target.value as VerificationField | 'all' }))} className={controlClass}>
                            <option value="all">All programme areas</option>
                            {VERIFICATION_FIELDS.map((field) => <option key={field.id} value={field.id}>{field.label}</option>)}
                        </select>
                    </label>
                    <label>
                        <span className="block text-xs font-bold uppercase tracking-wide text-ink-soft">Study mode</span>
                        <select value={filters.mode} onChange={(event) => setFilters((current) => ({ ...current, mode: event.target.value as VerificationMode | 'all' }))} className={controlClass}>
                            <option value="all">All study modes</option>
                            {VERIFICATION_MODES.map((mode) => <option key={mode.id} value={mode.id}>{mode.label}</option>)}
                        </select>
                    </label>
                </div>
                {filters.mode === 'distance-online' ? <p className="mt-3 rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-ink">Distance and online programmes require separate mode- and session-specific checks. Some regulated programmes have additional restrictions; confirm the current official rules before enrolling.</p> : null}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <p role="status" className="text-sm font-bold text-ink">{authorities.length} {authorities.length === 1 ? 'authority' : 'authorities'} to explore</p>
                    <button type="button" onClick={() => setFilters(DEFAULT_VERIFICATION_FILTERS)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:border-navy-600 focus-visible:outline-2 focus-visible:outline-offset-2">Show all authorities</button>
                </div>
            </section>

            <section aria-label="Official authorities" className="grid gap-4 lg:grid-cols-2">
                {authorities.map((authority) => <AuthorityCard key={authority.id} authority={authority} />)}
            </section>

            <section aria-labelledby="verification-checklist-heading" className="rounded-2xl border border-navy-100 bg-white p-4 shadow-card sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <ShieldCheck className="h-5 w-5 text-navy-700" aria-hidden="true" />
                        <h2 id="verification-checklist-heading" className="text-lg font-extrabold text-ink">Before you submit an application or pay</h2>
                    </div>
                    <p role="status" className="rounded-full bg-navy-50 px-3 py-1 text-sm font-bold text-navy-800">{steps.length} / {VERIFICATION_CHECKLIST.length} steps marked</p>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Use this checklist while following the official sources. Ticking a box records your progress only on this page; it does not independently verify a college, course or institution.</p>
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                    {VERIFICATION_CHECKLIST.map((step) => (
                        <li key={step.id}>
                            <label className="flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border border-line p-3 text-sm leading-relaxed text-ink hover:border-navy-500">
                                <input type="checkbox" checked={steps.includes(step.id)} onChange={() => setSteps((current) => toggleVerificationStep(current, step.id))} className="mt-0.5 h-5 w-5 shrink-0 accent-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2" />
                                <span>{step.label}</span>
                            </label>
                        </li>
                    ))}
                </ul>
                {steps.length === VERIFICATION_CHECKLIST.length ? (
                    <p className="mt-3 flex items-start gap-2 text-sm font-semibold text-navy-800"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /> All steps marked. This is not a recognition or approval decision. If anything remains unclear, contact the responsible authority before enrolling.</p>
                ) : null}
                <button type="button" onClick={() => setSteps([])} className="mt-3 min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:border-navy-600 focus-visible:outline-2 focus-visible:outline-offset-2">Reset checklist</button>
            </section>
        </div>
    );
}
