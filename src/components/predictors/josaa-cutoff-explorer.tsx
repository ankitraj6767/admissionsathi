'use client';

import { useMemo, useState } from 'react';
import { ArrowUpRight, Filter, History, Info, RotateCcw, ShieldCheck } from 'lucide-react';
import {
    DEFAULT_JOSAA_FILTERS, filterJosaaRows, josaaFilterOptions, josaaRankListLabel,
    JOSAA_GENDER_POOLS, JOSAA_SEAT_TYPES, JOSAA_RESULT_URL,
    type JosaaPublicRow,type JosaaPackedRow,unpackJosaaRows, type JosaaFilters, type JosaaGenderPool, type JosaaSeatType, type JosaaRankList,
} from '@/lib/josaa-cutoff-filters';

function FilterSelect({
    id, label, value, options, onChange,
}: {
    id: string; label: string; value: string;
    options: readonly { value: string; label: string }[];
    onChange: (value: string) => void;
}) {
    return (
        <div className="min-w-0 space-y-1.5">
            <label htmlFor={id} className="block text-xs font-bold text-ink">{label}</label>
            <select
                id={id}
                value={value}
                onChange={event => onChange(event.target.value)}
                className="min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600"
            >
                {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
        </div>
    );
}

function RankValue({ raw, list, seatType }: { raw: string; list: JosaaRankList; seatType: JosaaSeatType }) {
    const preparatory = list === 'Preparatory Rank List';
    return (
        <div className="space-y-1">
            <div className="font-extrabold tabular-nums text-ink">{raw}</div>
            <span className={preparatory
                ? 'inline-flex rounded-md border border-orange-200 bg-orange-50 px-1.5 py-0.5 text-[10px] font-bold leading-snug text-orange-800'
                : 'block text-[11px] leading-snug text-ink-soft'}
            >
                {josaaRankListLabel(list, seatType)}
            </span>
        </div>
    );
}

function ProgrammeLabel({ row }: { row: JosaaPublicRow }) {
    return (
        <>
            <span className="font-bold text-ink">{row.reportedAcademicProgramName.replace(' (4 Years, Bachelor of Technology)', '')}</span>
            <span className="mt-0.5 block text-[11px] text-ink-soft">B.Tech · 4 years</span>{row.sourceTableRow!==undefined&&<span className="mt-0.5 block text-[11px] text-ink-soft">Official all-IIT table row {row.sourceTableRow}</span>}
        </>
    );
}

export function JosaaCutoffExplorer({ packedRows }: { packedRows: readonly JosaaPackedRow[] }) {
    const rows=useMemo(()=>unpackJosaaRows(packedRows),[packedRows]);
    const [filters, setFilters] = useState<JosaaFilters>(DEFAULT_JOSAA_FILTERS);
    const [page,setPage]=useState(1);
    const options = useMemo(() => josaaFilterOptions(rows), [rows]);
    const matching = useMemo(() => filterJosaaRows(rows, filters), [rows, filters]);
    const set = <K extends keyof JosaaFilters>(key: K, value: JosaaFilters[K]) => {setFilters(prev => ({ ...prev, [key]: value }));setPage(1);};
    const pages=Math.max(1,Math.ceil(matching.length/25)),shown=matching.slice((page-1)*25,page*25);
    const countLabel = matching.length === 1 ? '1 matching record' : matching.length + ' matching records';

    return (
        <div className="space-y-5">
            <section className="rounded-panel border border-line bg-white p-4 shadow-card sm:p-5" aria-labelledby="cutoff-filters-heading">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <h2 id="cutoff-filters-heading" className="flex items-center gap-2 text-base font-extrabold text-navy-800">
                            <Filter aria-hidden="true" className="h-4 w-4 text-navy-600" /> Filter official historical records
                        </h2>
                        <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-soft">
                            Choose a specific seat type and gender pool. These are JoSAA allocation pools, not predictions or a statement of your eligibility.
                        </p>
                    </div>
                    <button type="button" onClick={() => {setFilters({ ...DEFAULT_JOSAA_FILTERS });setPage(1);}}
                        className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Reset filters
                    </button>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                    <FilterSelect id="josaa-institute" label="Institute" value={filters.institute}
                        options={[{ value: 'all', label: 'All '+options.institutes.length+' IITs' }, ...options.institutes]} onChange={value => set('institute', value)} />
                    <FilterSelect id="josaa-programme" label="Academic programme" value={filters.programme}
                        options={[{ value: 'all', label: 'All programmes in this cohort' }, ...options.programmes]} onChange={value => set('programme', value)} />
                    <FilterSelect id="josaa-seat-type" label="Seat type / category" value={filters.seatType}
                        options={JOSAA_SEAT_TYPES.map(value => ({ value, label: value }))} onChange={value => set('seatType', value as JosaaSeatType)} />
                    <FilterSelect id="josaa-gender-pool" label="Gender pool" value={filters.genderPool}
                        options={JOSAA_GENDER_POOLS.map(value => ({ value, label: value }))} onChange={value => set('genderPool', value as JosaaGenderPool)} />
                    <FilterSelect id="josaa-quota" label="Quota" value={filters.quota}
                        options={[{ value: 'AI', label: 'All India (AI)' }]} onChange={() => set('quota', 'AI')} />
                </div>
                <div className="mt-4 flex items-start gap-2 rounded-xl border border-navy-100 bg-navy-50 p-3 text-xs leading-relaxed text-navy-800">
                    <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <p><strong>Use the matching rank list:</strong> OPEN uses the common rank list, reserved seats use their respective category rank list, and PwD seats use the corresponding PwD rank list. A rank ending in P belongs to the preparatory rank list and is not comparable to an ordinary rank.</p>
                </div>
            </section>

            <section className="overflow-hidden rounded-panel border border-line bg-white shadow-card" aria-labelledby="cutoff-results-heading">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4 sm:p-5">
                    <div>
                        <h2 id="cutoff-results-heading" className="flex items-center gap-2 text-base font-extrabold text-navy-800">
                            <History className="h-4 w-4" aria-hidden="true" /> JoSAA 2026 · Round 5
                        </h2>
                        <p role="status" aria-live="polite" className="mt-1 text-sm font-bold text-ink">{countLabel}{matching.length>0&&` · Showing ${(page-1)*25+1}–${Math.min(page*25,matching.length)}`}</p>
                        <p className="mt-0.5 text-xs text-ink-soft">All India (AI) · {filters.seatType} · {filters.genderPool}</p>
                    </div>
                    <a href={JOSAA_RESULT_URL} target="_blank" rel="noopener noreferrer"
                        className="inline-flex min-h-11 items-center gap-1.5 text-xs font-bold text-navy-700 underline underline-offset-4 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
                        Verify at JoSAA <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                    </a>
                </div>

                {matching.length === 0 ? (
                    <div className="p-8 text-center">
                        <p className="font-bold text-ink">No reported rows match these filters.</p>
                        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-ink-soft">
                            This is a limited {options.institutes.length}-IIT cohort. Absence here is not evidence that a seat or category was unavailable.
                        </p>
                    </div>
                ) : (
                    <>
                        <div className="hidden overflow-x-auto md:block">
                            <table className="w-full min-w-[600px] text-left text-sm">
                                <caption className="sr-only">Official historical opening and closing ranks for the selected seat type, gender pool and quota in JoSAA 2026 Round 5</caption>
                                <thead className="bg-muted/70 text-xs font-bold text-ink-soft">
                                    <tr>
                                        <th scope="col" className="px-5 py-3">Institute</th>
                                        <th scope="col" className="px-4 py-3">Academic programme</th>
                                        <th scope="col" className="px-4 py-3">Opening rank</th>
                                        <th scope="col" className="px-4 py-3">Closing rank</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {shown.map(row => (
                                        <tr key={row.sourceId + '|' + row.reportedAcademicProgramName} className="align-top hover:bg-muted/30">
                                            <th scope="row" className="px-5 py-3.5 text-sm font-bold text-ink">
                                                {(row.reportedInstituteName ?? row.institutionName).replace('Indian Institute of Technology ', 'IIT ')}
                                                <span className="mt-0.5 block text-[11px] font-normal text-ink-soft">{row.city}, {row.state}</span>
                                            </th>
                                            <td className="px-4 py-3.5"><ProgrammeLabel row={row} /></td>
                                            <td className="px-4 py-3.5"><RankValue raw={row.openingRankRaw} list={row.openingRankList} seatType={row.seatType} /></td>
                                            <td className="px-4 py-3.5"><RankValue raw={row.closingRankRaw} list={row.closingRankList} seatType={row.seatType} /></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <ul className="grid gap-3 p-3 md:hidden" aria-label="Matching historical records">
                            {shown.map(row => (
                                <li key={row.sourceId + '|' + row.reportedAcademicProgramName} className="rounded-xl border border-line bg-white p-3.5">
                                    <p className="text-xs font-extrabold uppercase tracking-wide text-navy-700">{(row.reportedInstituteName ?? row.institutionName).replace('Indian Institute of Technology ', 'IIT ')}</p>
                                    <div className="mt-1 text-sm"><ProgrammeLabel row={row} /></div>
                                    <p className="mt-1 text-xs text-ink-soft">{row.city}, {row.state}</p>
                                    <dl className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-muted/60 p-3">
                                        <div>
                                            <dt className="mb-1 text-[11px] font-bold text-ink-soft">Opening rank</dt>
                                            <dd><RankValue raw={row.openingRankRaw} list={row.openingRankList} seatType={row.seatType} /></dd>
                                        </div>
                                        <div>
                                            <dt className="mb-1 text-[11px] font-bold text-ink-soft">Closing rank</dt>
                                            <dd><RankValue raw={row.closingRankRaw} list={row.closingRankList} seatType={row.seatType} /></dd>
                                        </div>
                                    </dl>
                                </li>
                            ))}
                        </ul>
                        {pages>1&&<nav aria-label="Rank results pages" className="flex flex-wrap items-center justify-center gap-3 border-t border-line p-3"><button type="button" disabled={page===1} onClick={()=>setPage(p=>p-1)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-bold text-navy-700 disabled:opacity-50">Previous</button><span className="text-sm text-ink-soft">Page {page} of {pages}</span><button type="button" disabled={page===pages} onClick={()=>setPage(p=>p+1)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-bold text-navy-700 disabled:opacity-50">Next</button></nav>}
                    </>
                )}
                <div className="flex items-start gap-2 border-t border-line bg-muted/30 p-4 text-xs leading-relaxed text-ink-soft">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-navy-700" aria-hidden="true" />
                    <p>Historical reference only. No admission probability, future cutoff, seat count, or guarantee is derived from these rows.</p>
                </div>
            </section>
        </div>
    );
}
