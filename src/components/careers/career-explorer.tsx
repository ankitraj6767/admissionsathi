'use client';

import { useState } from 'react';
import { ArrowUpRight, Bookmark, Check, Compass, Filter, Search, X } from 'lucide-react';
import { CAREER_SECTORS, CAREER_STAGES, type CareerPathway, type CareerSector, type CareerStage } from '@/config/career-explorer';
import { EMPTY_CAREER_FILTERS, filterCareers, MAX_CAREER_SHORTLIST, shortlistedCareers, toggleCareerShortlist, type CareerFilters } from '@/lib/career-explorer';

const labelClass = 'block text-xs font-bold uppercase tracking-wide text-ink-soft';
const controlClass = 'mt-1.5 min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-medium text-ink focus:border-navy-500 focus:outline-none focus:ring-2 focus:ring-navy-100';
const sourceClass = 'inline-flex min-h-11 items-center gap-1 break-words text-sm font-bold text-navy-700 underline underline-offset-4 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2';
const sourceType = {
    'occupation-reference': 'Occupation reference',
    'qualification-reference': 'Qualification reference',
    'regulatory-guidance': 'Regulatory guidance',
};

function PathwayCard({ path, selected, full, toggle }: { path: CareerPathway; selected: boolean; full: boolean; toggle: () => void }) {
    const sector = CAREER_SECTORS.find((s) => s.id === path.sector)?.label;
    const heading = 'career-' + path.id;
    return (
        <article aria-labelledby={heading} className="flex min-w-0 flex-col rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-xs font-bold text-navy-700">{sector}</p>
                    <h3 id={heading} className="mt-1 break-words text-xl font-extrabold leading-snug text-ink">{path.title}</h3>
                </div>
                <button type="button" onClick={toggle} aria-pressed={selected} aria-label={selected ? 'Remove ' + path.title + ' from shortlist' : 'Shortlist ' + path.title}
                    disabled={full && !selected}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:border-navy-600 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45">
                    {selected ? <Check className="h-4 w-4" aria-hidden="true" /> : <Bookmark className="h-4 w-4" aria-hidden="true" />}
                    {selected ? 'Saved' : 'Save'}
                </button>
            </div>
            <dl className="mt-4 space-y-3 text-sm leading-relaxed text-ink-soft">
                <div><dt className="font-extrabold text-ink">What the work involves</dt><dd className="mt-0.5">{path.work}</dd></div>
                <div><dt className="font-extrabold text-ink">Education to investigate</dt><dd className="mt-0.5">{path.explore}</dd></div>
                <div className="rounded-xl border border-navy-100 bg-navy-50/50 p-3">
                    <dt className="font-extrabold text-navy-800">Try a small learning activity</dt><dd className="mt-0.5 text-ink">{path.experiment}</dd>
                </div>
                <div><dt className="font-extrabold text-ink">Check before enrolling</dt><dd className="mt-0.5">{path.verify}</dd></div>
            </dl>
            <div className="mt-auto border-t border-line pt-3">
                <p className="mt-1 text-xs font-bold text-ink-soft">{sourceType[path.source.type]} · {path.source.publisher}</p>
                <a href={path.source.url} className={sourceClass} target="_blank" rel="noopener noreferrer">{path.source.title} <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="sr-only"> (opens in new tab)</span></a>
                {path.source.context ? <p className="text-xs leading-relaxed text-ink-soft">{path.source.context}</p> : null}
            </div>
        </article>
    );
}

export function CareerExplorer() {
    const [filters, setFilters] = useState<CareerFilters>(EMPTY_CAREER_FILTERS);
    const [shortlist, setShortlist] = useState<string[]>([]);
    const results = filterCareers(filters);
    const saved = shortlistedCareers(shortlist);
    const full = saved.length === MAX_CAREER_SHORTLIST;
    const toggle = (id: string) => setShortlist((current) => toggleCareerShortlist(current, id));

    return (
        <div className="space-y-5">
            <section aria-labelledby="career-filter-heading" className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6">
                <div className="flex items-center gap-2">
                    <Filter className="h-5 w-5 text-navy-700" aria-hidden="true" />
                    <h2 id="career-filter-heading" className="text-lg font-extrabold text-ink">Find pathways to explore</h2>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-ink-soft">Choose your study stage as a browsing preference, not an eligibility assessment.</p>
                <div className="mt-4 grid gap-3 md:grid-cols-3">
                    <label>
                        <span className={labelClass}>Study stage</span>
                        <select className={controlClass} value={filters.stage} onChange={(event) => setFilters((current) => ({ ...current, stage: event.target.value as CareerStage | 'all' }))}>
                            <option value="all">All study stages</option>
                            {CAREER_STAGES.map((stage) => <option key={stage.id} value={stage.id}>{stage.label}</option>)}
                        </select>
                    </label>
                    <label>
                        <span className={labelClass}>Career area</span>
                        <select className={controlClass} value={filters.sector} onChange={(event) => setFilters((current) => ({ ...current, sector: event.target.value as CareerSector | 'all' }))}>
                            <option value="all">All career areas</option>
                            {CAREER_SECTORS.map((sector) => <option key={sector.id} value={sector.id}>{sector.label}</option>)}
                        </select>
                    </label>
                    <label>
                        <span className={labelClass}>Search roles or interests</span>
                        <span className="relative block">
                            <Search className="pointer-events-none absolute left-3 top-5 h-4 w-4 text-ink-soft" aria-hidden="true" />
                            <input className={controlClass + ' pl-9'} type="search" maxLength={100} placeholder="Try coding, finance, B.Arch…" value={filters.query} onChange={(event) => setFilters((current) => ({ ...current, query: event.target.value }))} />
                        </span>
                    </label>
                </div>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                    <p role="status" className="text-sm font-semibold text-ink">{results.length} {results.length === 1 ? 'pathway' : 'pathways'} shown</p>
                    <button type="button" className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:border-navy-600 focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => setFilters(EMPTY_CAREER_FILTERS)}>Clear filters</button>
                </div>
            </section>

            <section aria-labelledby="career-shortlist-heading" className="rounded-2xl border border-navy-100 bg-white p-4 shadow-card sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                        <Bookmark className="h-5 w-5 text-navy-700" aria-hidden="true" />
                        <h2 id="career-shortlist-heading" className="text-lg font-extrabold text-ink">Your exploration shortlist</h2>
                    </div>
                    <p role="status" className="rounded-full bg-navy-50 px-3 py-1 text-sm font-bold text-navy-800">{saved.length} / {MAX_CAREER_SHORTLIST} selected</p>
                </div>
                {saved.length === 0 ? <p className="mt-2 text-sm leading-relaxed text-ink-soft">Save up to three pathways to compare the education options and first learning activities. Your shortlist stays only on this page while you explore.</p> : (
                    <>
                        {full ? <p className="mt-2 text-sm text-ink-soft">Shortlist full. Remove a pathway before adding another.</p> : null}
                        <ul className="mt-4 grid gap-3 md:grid-cols-3">
                            {saved.map((path) => (
                                <li key={path.id} className="min-w-0 rounded-xl border border-line p-3.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="break-words text-sm font-extrabold text-ink">{path.title}</h3>
                                        <button type="button" onClick={() => toggle(path.id)} aria-label={'Remove ' + path.title + ' from shortlist'} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-line text-ink-soft hover:text-navy-800 focus-visible:outline-2 focus-visible:outline-offset-2"><X className="h-4 w-4" aria-hidden="true" /></button>
                                    </div>
                                    <p className="mt-2 text-xs font-bold text-ink">Education to investigate</p>
                                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{path.explore}</p>
                                    <p className="mt-3 text-xs font-bold text-ink">First learning activity</p>
                                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{path.experiment}</p>
                                    <a className={sourceClass + ' mt-1'} href={path.source.url} target="_blank" rel="noopener noreferrer">Read official source <ArrowUpRight className="h-4 w-4" aria-hidden="true" /><span className="sr-only"> (opens in new tab)</span></a>
                                </li>
                            ))}
                        </ul>
                        <button type="button" className="mt-3 min-h-11 rounded-xl border border-line px-3 text-sm font-semibold text-navy-700 hover:border-navy-600 focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => setShortlist([])}>Clear shortlist</button>
                    </>
                )}
            </section>

            {results.length ? (
                <section aria-label="Career pathways" className="grid items-stretch gap-4 lg:grid-cols-2">
                    {results.map((path) => <PathwayCard key={path.id} path={path} selected={shortlist.includes(path.id)} full={full} toggle={() => toggle(path.id)} />)}
                </section>
            ) : (
                <section aria-labelledby="career-empty-heading" className="rounded-2xl border border-dashed border-line bg-white p-8 text-center">
                    <Compass className="mx-auto h-8 w-8 text-navy-600" aria-hidden="true" />
                    <h2 id="career-empty-heading" className="mt-3 text-base font-extrabold text-ink">No pathways match these filters</h2>
                    <p className="mx-auto mt-2 max-w-md text-sm text-ink-soft">The guide is a limited, curated collection, not a complete occupation directory. Try a broader term or clear the filters.</p>
                    <button type="button" className="mt-4 min-h-11 rounded-xl bg-navy-700 px-4 font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2" onClick={() => setFilters(EMPTY_CAREER_FILTERS)}>Show all pathways</button>
                </section>
            )}
        </div>
    );
}
