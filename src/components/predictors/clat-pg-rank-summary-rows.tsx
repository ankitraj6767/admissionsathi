'use client';

import {useState} from 'react';
import type {ClatRankRow} from '@/lib/clat-pg-historical-ranks';
import {compareClatRank,validClatRank} from '@/lib/clat-rank-comparison';

const rankLabel=(rank:string|null)=>rank==='**'?'** (deemed fulfilled)':rank==='-'?'— (issuer dash)':rank===null?'Not listed':Number(rank).toLocaleString('en-IN');
export function ClatPgRankSummaryRows({rows,reservation}:{rows:ClatRankRow[];reservation:string}){
    const [rank,setRank]=useState('');
    const [metric,setMetric]=useState<'air'|'categoryRank'>('air');
    const compare=reservation!==''&&validClatRank(rank.trim())!==null;
    return <div>
        {reservation ? <div className="mb-4 rounded-xl border border-line bg-blue-50 p-4">
            <label htmlFor="clat-rank-kind" className="block text-sm font-bold text-ink">Choose exact rank type</label>
            <select id="clat-rank-kind" value={metric} onChange={e=>{setMetric(e.target.value==='categoryRank'?'categoryRank':'air');setRank('');}}
                className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                <option value="air">CLAT PG All India Rank (AIR)</option><option value="categoryRank">Exact reservation category rank</option>
            </select>
            <label htmlFor="clat-local-rank" className="mt-3 block text-sm font-bold text-ink">Your compatible {metric==='air'?'AIR':'exact category rank'} (optional)</label>
            <input id="clat-local-rank" value={rank} onChange={e=>setRank(e.target.value.slice(0,7))} inputMode="numeric" autoComplete="off"
                aria-describedby="clat-rank-help" className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
            <p id="clat-rank-help" className="mt-2 text-sm text-ink-soft">Use the corresponding rank from the same category and counselling scope. AIR and category rank are not interchangeable. The rank stays in this browser, and the comparison covers displayed rows only.</p>
            {rank&&!compare&&<p role="status" className="mt-2 text-xs font-semibold text-amber-800">Enter a positive whole-number rank.</p>}
        </div>:<p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-navy-900">Select one exact vertical or horizontal reservation to compare rank with matching historic rows. Different state, domicile and horizontal reservation categories are not combined.</p>}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Official CLAT PG historical cutoff rows">
            {rows.map(row=>{
                const status=compare?compareClatRank(rank.trim(),row[metric]):null;
                return <li key={row.entryId+'|'+row.type+'|'+row.reservation} className="flex min-w-0 flex-col rounded-xl border border-line bg-white p-3">
                    <h3 className="break-words text-sm font-extrabold text-ink">{row.programme}</h3>
                    <p className="mt-2 break-words text-xs font-semibold text-ink-soft">{row.type==='vertical'?'Vertical':'Horizontal'} · {row.reservation}</p>
                    <dl className="mt-3 grid grid-cols-2 gap-2">
                        <div><dt className="text-xs font-semibold text-ink-soft">AIR cutoff</dt><dd className="text-sm font-extrabold text-ink">{rankLabel(row.air)}</dd></div>
                        <div><dt className="text-xs font-semibold text-ink-soft">Category rank cutoff</dt><dd className="text-sm font-extrabold text-ink">{rankLabel(row.categoryRank)}</dd></div>
                    </dl>
                    <p className="mt-2 text-xs text-ink-soft">Issuer-listed reservation seats: {row.seats} (not current vacancies)</p>
                    {status==='at-or-better'&&<p className="mt-2 rounded-lg bg-green-50 px-2 py-1 text-xs font-bold text-green-800">At or better than historical cutoff</p>}
                    {status==='beyond'&&<p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">Beyond historical cutoff</p>}
                    {(status==='not-listed'||status==='deemed-fulfilled')&&<p className="mt-2 text-xs text-ink-soft">No numeric cutoff for this metric; no comparison.</p>}
                    <a href={row.sourceUrl+'#page='+row.sourcePage} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official cutoff summary · p. {row.sourcePage} ↗</a>
                </li>;
            })}
        </ul>
    </div>;
}
