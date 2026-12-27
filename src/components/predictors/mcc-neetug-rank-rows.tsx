'use client';

import {useState} from 'react';
import type {MccRankRow} from '@/lib/mcc-neetug-round1-ranks';
import {mccUgRank,compareMccUgRank} from '@/lib/mcc-neetug-rank-comparison';
const fmt=(n:number)=>n.toLocaleString('en-IN');

export function MccNeetUgRankRows({rows,scope,sourceUrl}:{rows:MccRankRow[];scope:{ quota:string; programme:string; category:string } | null;sourceUrl:string}){
    const [rank,setRank]=useState('');
    const [confirmed,setConfirmed]=useState(false);
    const comparisonAllowed=scope !== null && !!scope.quota && !!scope.programme && !!scope.category && rows.length > 0 && rows.every(row=>row.quota===scope.quota && row.programme===scope.programme && row.allottedCategory===scope.category);
    const validRank=mccUgRank(rank.trim())!==null;
    const compare=comparisonAllowed&&confirmed&&validRank;
    return <div>
        {comparisonAllowed?<div className="mb-4 rounded-xl border border-line bg-blue-50 p-4">
            <label htmlFor="mcc-ug-rank" className="block font-bold text-ink">Your compatible NEET UG overall rank (optional)</label>
            <input id="mcc-ug-rank" value={rank} onChange={e=>setRank(e.target.value.length > 64 ? 'Input too long' : e.target.value)} aria-invalid={!!rank && !validRank} inputMode="numeric" autoComplete="off"
                aria-describedby="mcc-ug-rank-help" className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
            <p id="mcc-ug-rank-help" className="mt-2 text-sm text-ink-soft">Use the overall examination rank corresponding to MCC’s reported Rank column, not a state merit/category rank. Your rank stays in this browser. Comparisons apply to displayed groups only, using the last observed allotted rank.</p>
            <p className="mt-3 text-sm font-semibold text-ink">Selected 2026 final Round 1 scope: {scope?.quota} · {scope?.programme} · {scope?.category} allotted seat category.</p>
            <label className="mt-2 flex min-h-11 items-start gap-2 text-sm text-ink"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} className="mt-1 size-5 shrink-0 accent-navy-700"/>I confirm my rank uses the same overall examination rank list and I intend to compare this exact allotted quota, programme and seat category.</label>
            {rank&&!validRank&&<p role="status" className="mt-2 text-xs text-amber-800">Enter a positive whole-number rank of up to seven digits. The full entry must be valid.</p>}
            {rank&&validRank&&!confirmed&&<p role="status" className="mt-2 text-xs text-ink-soft">Confirm compatibility and scope to display historical comparisons. This does not confirm eligibility or a seat.</p>}
        </div>:<div className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-navy-900">Select an exact allotted quota, programme and allotted seat category before comparing a rank. The candidate category is not the same as the allotted seat category.</div>}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Historical MCC NEET UG aggregate observed ranks">
            {rows.map(row=>{
                const status=compare?compareMccUgRank(rank.trim(),row.lastRank):null;
                const key=JSON.stringify([row.quota,row.institution,row.programme,row.allottedCategory]);
                return <li key={key} className="flex min-w-0 flex-col rounded-xl border border-line bg-white p-3">
                    <h3 className="break-words text-sm font-extrabold text-ink">{row.institution}</h3>
                    <p className="mt-1 break-words text-sm font-semibold text-ink">{row.programme}</p>
                    <p className="mt-2 text-xs text-ink-soft">{row.quota} · {row.allottedCategory} allotted seat category</p>
                    <dl className="mt-3 grid grid-cols-2 gap-2">
                        <div><dt className="text-xs text-ink-soft">First observed rank</dt><dd className="font-extrabold text-ink">{fmt(row.firstRank)}</dd></div>
                        <div><dt className="text-xs text-ink-soft">Last observed rank</dt><dd className="font-extrabold text-ink">{fmt(row.lastRank)}</dd></div>
                    </dl>
                    <p className="mt-2 text-xs text-ink-soft">{fmt(row.allotmentCount)} observed allotment record{row.allotmentCount===1?'':'s'} (not current vacancies or confirmed enrolments)</p>
                    {status==='at-or-better'&&<p className="mt-2 rounded-lg bg-green-50 px-2 py-1 text-xs font-bold text-green-800">At or better than the last observed rank</p>}
                    {status==='beyond'&&<p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">Beyond the last observed rank</p>}
                    <div className="mt-auto flex flex-wrap gap-x-3">
                        <a href={sourceUrl+'#page='+row.firstPage} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">First source p. {row.firstPage} ↗</a>
                        {row.lastPage!==row.firstPage&&<a href={sourceUrl+'#page='+row.lastPage} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Last source p. {row.lastPage} ↗</a>}
                    </div>
                </li>;
            })}
        </ul>
    </div>;
}
