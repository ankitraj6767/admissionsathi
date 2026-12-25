'use client';
import { useState } from 'react';
import { ArrowUpRight, RotateCcw } from 'lucide-react';
import { CAP_SEATS, DEFAULT_CAP_FILTERS, capSeatLabel, capFilterOptions, filterCapRows, type CapCutoffRow,type CapFilters,type CapSeatCode } from '@/lib/maharashtra-cap-cutoffs';
const style='mt-1.5 min-h-11 w-full rounded-xl border border-line bg-card px-3 py-2 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
const format=new Intl.NumberFormat('en-IN');
function SourceLinks({row}:{row:CapCutoffRow}){
    return <div className="flex flex-wrap gap-x-3">
        <a href={row.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1 text-xs font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Cutoff PDF, p. {row.sourcePdfPage}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true"/><span className="sr-only"> — {row.instituteName}, {row.programme} (opens in a new tab)</span></a>
        <a href={row.instituteSummaryUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center text-xs font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">Official institute details<span className="sr-only"> — {row.instituteName} (opens in a new tab)</span></a>
    </div>;
}
export function MaharashtraCapCutoffExplorer({rows}:{rows:readonly CapCutoffRow[]}){
    const [filters,setFilters]=useState<CapFilters>(DEFAULT_CAP_FILTERS);
    const opts=capFilterOptions(rows),choiceOpts=capFilterOptions(rows.filter(r=>filters.institute==='all'||r.instituteCode===filters.institute)).choices;
    const result=filterCapRows(rows,filters);
    return <section aria-labelledby="cap-cutoff-title" className="space-y-4">
        <div className="rounded-panel border border-line bg-card p-4 shadow-card sm:p-5">
            <div className="flex flex-wrap justify-between gap-3">
                <div><h2 id="cap-cutoff-title" className="text-base font-extrabold text-navy-800">Filter published cutoff cells</h2><p className="mt-1 text-sm leading-relaxed text-ink-soft">Choose one exact seat code. The source scope is fixed to CAP Round I, Stage I, Maharashtra State Level, 2026–27.</p></div>
                <button type="button" onClick={()=>setFilters({...DEFAULT_CAP_FILTERS})} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-line px-3 text-sm font-bold text-navy-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600"><RotateCcw className="h-4 w-4" aria-hidden="true"/>Reset filters</button>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
                <label htmlFor="cap-institute" className="text-xs font-bold text-ink">Institute
                    <select id="cap-institute" className={style} value={filters.institute} onChange={event=>setFilters(prev=>({...prev,institute:event.target.value as CapFilters['institute'],choice:'all'}))}>
                        <option value="all">All selected institutes</option>{opts.institutes.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                </label>
                <label htmlFor="cap-choice" className="text-xs font-bold text-ink">Programme and choice code
                    <select id="cap-choice" className={style} value={filters.choice} onChange={event=>setFilters(prev=>({...prev,choice:event.target.value as CapFilters['choice']}))}>
                        <option value="all">All selected programmes</option>{choiceOpts.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                </label>
                <label htmlFor="cap-seat" className="text-xs font-bold text-ink">Exact seat code
                    <select id="cap-seat" className={style} value={filters.seat} onChange={event=>setFilters(prev=>({...prev,seat:event.target.value as CapSeatCode}))}>
                        {CAP_SEATS.map(code=><option key={code} value={code}>{capSeatLabel(code)}</option>)}
                    </select>
                </label>
            </div>
            <p className="mt-3 rounded-xl border border-navy-100 bg-navy-50 p-3 text-xs leading-relaxed text-navy-800">The seat-code legend uses G for General, L for Ladies, and S for State Level. General does not mean men-only. EWS and TFWS are separate seat labels; this directory does not infer a candidate’s personal category, gender or eligibility.</p>
        </div>
        <p role="status" aria-live="polite" className="text-sm font-bold text-ink">{result.length} {result.length===1?'matching cutoff cell':'matching cutoff cells'}</p>
        {result.length===0?<div className="rounded-panel border border-line bg-card p-5 text-sm leading-relaxed text-ink-soft">No published cell in this selected extract matches your filters. Absence here is not evidence that a seat was unavailable or that you are ineligible. Consult the full official CAP document.</div>:<>
            <div className="hidden overflow-x-auto rounded-panel border border-line bg-card shadow-card md:block">
                <table className="w-full min-w-[700px] text-left text-sm">
                    <caption className="sr-only">Official selected Maharashtra CAP 2026 Round I Stage I cutoff cells by exact seat code</caption>
                    <thead className="bg-muted"><tr><th scope="col" className="p-3">Institute and programme</th><th scope="col" className="p-3">Seat code</th><th scope="col" className="p-3">MH State General Merit No.</th><th scope="col" className="p-3">Merit percentile</th><th scope="col" className="p-3">Source</th></tr></thead>
                    <tbody className="divide-y divide-line">{result.map(r=><tr key={r.choiceCode+'|'+r.seatCode}>
                        <th scope="row" className="p-3 text-sm font-bold text-ink">{r.instituteName}<span className="mt-1 block text-xs font-semibold text-ink-soft">{r.programme} · {r.choiceCode}</span></th>
                        <td className="p-3 font-semibold">{r.seatCode}</td>
                        <td className="p-3 font-extrabold tabular-nums">{format.format(r.meritNumber)}</td>
                        <td className="p-3 font-extrabold tabular-nums">{r.meritPercentileRaw}</td>
                        <td className="p-3"><SourceLinks row={r}/></td>
                    </tr>)}</tbody>
                </table>
            </div>
            <ul className="grid gap-3 md:hidden" aria-label="Matching state cutoff cells">{result.map(r=><li key={r.choiceCode+'|'+r.seatCode} className="min-w-0 rounded-panel border border-line bg-card p-4 shadow-card">
                <p className="text-xs font-bold text-navy-700">{r.instituteName}</p><h3 className="mt-1 font-extrabold text-ink">{r.programme}</h3>
                <p className="mt-1 text-xs text-ink-soft">Choice code {r.choiceCode} · {r.seatCode}</p>
                <dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-muted/50 p-3">
                    <div><dt className="text-[11px] font-bold text-ink-soft">MH State General Merit No.</dt><dd className="mt-1 text-lg font-extrabold tabular-nums text-ink">{format.format(r.meritNumber)}</dd></div>
                    <div><dt className="text-[11px] font-bold text-ink-soft">Merit percentile</dt><dd className="mt-1 break-all text-base font-extrabold tabular-nums text-ink">{r.meritPercentileRaw}</dd></div>
                </dl><SourceLinks row={r}/>
            </li>)}</ul>
        </>}
        <p className="text-xs leading-relaxed text-ink-soft">These are published cutoff values, not opening ranks or admission predictions. The state merit number is not an All India rank; the merit percentile is not raw marks.</p>
    </section>;
}
