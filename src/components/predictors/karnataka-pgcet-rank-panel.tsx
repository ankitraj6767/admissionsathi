'use client';

import {useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import type {KeaPgcetRow} from '@/lib/karnataka-pgcet-historical-ranks';
import {compareKeaPgcetRank,parseKeaPgcetRank} from '@/lib/karnataka-pgcet-rank-comparison';
type Props={rows:KeaPgcetRow[];columns:string[];category:string;categoryIndex:number;programme:'MBA'|'MCA';sourceUrl:string};
export function KarnatakaPgcetRankPanel({rows,columns,category,categoryIndex,programme,sourceUrl}:Props){
    const [raw,setRaw]=useState('');
    const selected=categoryIndex>=0;
    const attempted=raw.trim()!=='';
    return <div className="space-y-4">
        {selected&&<section aria-label="Optional exact historical rank comparison" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
            <h3 className="text-base font-extrabold text-ink">Compare the currently visible cutoffs</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">Enter only your actual 2025 PGCET {programme} rank from the matching programme rank list and selected printed seat category ({category}). Lower numerical rank is ahead of a displayed cutoff. This checks the visible page only, not other pages, rounds or programmes. It does not determine category or seat eligibility, admission probability or current vacancy.</p>
            <div className="mt-3 flex flex-wrap items-end gap-3">
                <label className="min-w-0 flex-1 text-sm font-bold text-ink sm:max-w-xs" htmlFor="kea-pgcet-rank">2025 PGCET {programme} rank (optional)
                    <input id="kea-pgcet-rank" inputMode="numeric" maxLength={6} autoComplete="off" value={raw} onChange={e=>setRaw(e.target.value.slice(0,6))} placeholder="e.g. 2500" className="mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm text-ink"/>
                </label>
                <button type="button" onClick={()=>setRaw('')} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Clear rank</button>
            </div>
            {attempted&&parseKeaPgcetRank(raw)===null&&<p role="status" className="mt-2 text-sm font-semibold text-amber-900">Enter a positive whole rank, no marks, percentile or decimal value.</p>}
            <p className="mt-2 text-xs text-ink-soft">Rank input is local browser state, not submitted, stored or put in the URL by this tool; changing filters or pages resets it.</p>
        </section>}
        <ul className="grid gap-3 md:grid-cols-2">
            {rows.map(row=>{
                const cutoff=selected?row.ranks[categoryIndex]:null;
                const comparison=selected&&attempted?compareKeaPgcetRank(raw,cutoff,row.ambiguous):null;
                return <li className="min-w-0 rounded-2xl border border-line bg-card p-4 shadow-card" key={row.id}>
                    <p className="text-xs font-bold text-navy-700">KEA code {row.code} · PDF page {row.page} · printed programme row {row.ordinal}</p>
                    <h3 className="mt-1 break-words text-sm font-extrabold text-ink sm:text-base">{row.name}</h3>
                    <p className="mt-1 break-words text-xs text-ink-soft">{row.course}</p>
                    {row.ambiguous&&<p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-900">The issuer prints this same programme label more than once without a distinct programme code. Source row retained separately; no personal comparison for ambiguous labels.</p>}
                    {selected?<div className="mt-3 rounded-xl bg-muted p-3">
                        <p className="text-xs font-semibold text-ink-soft">{category} printed cutoff rank</p>
                        <p className="mt-1 text-lg font-extrabold text-ink">{cutoff===null?'Not reported (--)':cutoff.toLocaleString('en-IN')}</p>
                    </div>:<dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-muted p-3 sm:grid-cols-4">
                        {columns.map((c,i)=><div key={c}><dt className="text-xs font-semibold text-ink-soft">{c}</dt><dd className="mt-1 text-sm font-extrabold text-ink">{row.ranks[i]===null?'--':row.ranks[i]!.toLocaleString('en-IN')}</dd></div>)}
                    </dl>}
                    <div aria-live="polite">
                        {comparison==='at-or-ahead-of-recorded-cutoff'&&<p className="mt-2 rounded-lg bg-green-50 p-2 text-xs font-bold text-green-800">At or ahead of this historical recorded cutoff. Not an admission result.</p>}
                        {comparison==='behind-recorded-cutoff'&&<p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-bold text-amber-900">Behind this historical recorded cutoff. Not a prediction for another round or year.</p>}
                        {comparison==='not-reported'&&<p className="mt-2 text-xs text-ink-soft">No numerical comparison: issuer prints a dash for this cell.</p>}
                    </div>
                    <a href={sourceUrl+'#page='+row.page} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-navy-700 underline underline-offset-4">Verify PDF page {row.page}<ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0"/><span className="sr-only"> (opens in new tab)</span></a>
                </li>;
            })}
        </ul>
    </div>;
}
