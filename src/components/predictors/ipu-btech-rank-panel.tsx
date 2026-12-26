'use client';
import {useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import type {IpuBtechRankCell} from '@/lib/ipu-btech-historical-ranks';
import {compareIpuBtechRank,parseIpuBtechRank} from '@/lib/ipu-btech-rank-comparison';

type Props={rows:IpuBtechRankCell[];category:string;sourceUrl:string};
export function IpuBtechRankPanel({rows,category,sourceUrl}:Props){
    const [rank,setRank]=useState('');
    const [confirmed,setConfirmed]=useState(false);
    const attempted=rank.trim()!=='';
    return <div className="space-y-4">
        {category&&<section aria-label="Optional historical rank comparison" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
            <h3 className="text-base font-extrabold text-ink">Compare only the matching source rank</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">The report prints Min Rank and Max Rank but does not identify every displayed rank as a national AIR, category rank or other rank list. Verify that your actual rank uses the same list and selected printed category ({category}). This compares only visible unannotated, ordered rows, not admission chances or current eligibility.</p>
            <label htmlFor="ipu-same-list" className="mt-3 flex min-h-11 items-start gap-2 text-sm font-bold text-ink">
                <input id="ipu-same-list" type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);if(!e.target.checked)setRank('');}} className="mt-1 h-5 w-5 shrink-0"/>
                I have verified the exact 2026 GGSIPU B.Tech source rank basis and printed category; I am not entering marks, percentile or a different rank list.
            </label>
            <div className="mt-2 flex flex-wrap items-end gap-3">
                <label className="min-w-0 flex-1 text-sm font-bold text-ink sm:max-w-xs" htmlFor="ipu-rank">Matching 2026 source rank (optional)
                    <input id="ipu-rank" inputMode="numeric" autoComplete="off" maxLength={7} disabled={!confirmed} value={rank} onChange={e=>setRank(e.target.value.slice(0,7))} placeholder="e.g. 80000" className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink disabled:opacity-60"/>
                </label>
                <button type="button" onClick={()=>{setRank('');setConfirmed(false);}} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Clear rank</button>
            </div>
            {attempted&&parseIpuBtechRank(rank)===null&&<p role="status" className="mt-2 text-sm font-semibold text-amber-900">Enter a positive whole rank, not a score or percentile.</p>}
            <p className="mt-2 text-xs text-ink-soft">This tool does not store or submit your rank or put it in the URL. Changing source filters or pages resets the local input.</p>
        </section>}
        <ul className="grid gap-3 md:grid-cols-2">
            {rows.map(r=>{
                const comparison=category&&attempted?compareIpuBtechRank(rank,r.minRank,r.maxRank,r.minAnnotation,r.maxAnnotation,confirmed):null;
                return <li key={r.id} className="min-w-0 rounded-2xl border border-line bg-card p-4 shadow-card">
                    <p className="text-xs font-bold text-navy-700">Source serial {r.serial} · {r.category} · PDF page {r.page}</p>
                    <h3 className="mt-1 break-words text-sm font-extrabold text-ink sm:text-base">{r.institute}</h3>
                    <p className="mt-1 break-words text-xs text-ink-soft">{r.course}</p>
                    <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-muted p-3">
                        <div className="min-w-0"><dt className="text-xs font-semibold text-ink-soft">Printed Min Rank</dt><dd className="text-lg font-extrabold text-ink">{r.minRank.toLocaleString('en-IN')}</dd>{r.minAnnotation&&<dd className="break-words text-xs text-ink-soft">{r.minAnnotation}</dd>}</div>
                        <div className="min-w-0"><dt className="text-xs font-semibold text-ink-soft">Printed Max Rank</dt><dd className="text-lg font-extrabold text-ink">{r.maxRank.toLocaleString('en-IN')}</dd>{r.maxAnnotation&&<dd className="break-words text-xs text-ink-soft">{r.maxAnnotation}</dd>}</div>
                    </dl>
                    {!r.comparable&&<p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-900">Issuer annotation or priority scope: endpoints are retained as printed (even if numerically reversed or the annotation is incomplete). No ordinary rank comparison for this cell.</p>}
                    <div aria-live="polite">
                        {comparison==='at-or-ahead-of-printed-max-rank'&&<p className="mt-2 rounded-lg bg-green-50 p-2 text-xs font-bold text-green-800">At or ahead of the printed historical Max Rank. Not an admission result.</p>}
                        {comparison==='behind-printed-max-rank'&&<p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-bold text-amber-900">Behind the printed historical Max Rank. Not a forecast or another year’s eligibility.</p>}
                    </div>
                    <details className="mt-2 rounded-xl border border-line p-2"><summary className="min-h-11 cursor-pointer py-2 text-xs font-bold text-navy-800">Literal source cell</summary><p className="break-words text-sm text-ink-soft">{r.printed}</p></details>
                    <a href={sourceUrl+'#page='+r.page} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-navy-700 underline underline-offset-4">Verify PDF page {r.page}<ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0"/><span className="sr-only"> (opens in new tab)</span></a>
                </li>;
            })}
        </ul>
    </div>;
}
