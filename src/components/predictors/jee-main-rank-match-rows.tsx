'use client';

import {useState} from 'react';
import type {JeeMainRankRow,JeeFilters} from '@/lib/jee-main-round5-ranks';
import {JOSAA_RANK_LISTS,validateJosaaRankScope,josaaRankListForSeatType,positiveRank,compareExactClosingRank} from '@/lib/source-native-rank-scope';
const fmt=(value:string)=>Number(value).toLocaleString('en-IN');

export function JeeMainRankMatchRows({rows,filters,sourceUrl}:{rows:JeeMainRankRow[];filters:JeeFilters;sourceUrl:string}){
    const [rankList,setRankList]=useState('');
    const [rank,setRank]=useState('');
    const [confirmed,setConfirmed]=useState(false);
    const scopeDecision=validateJosaaRankScope({
        year:2026,round:5,programme:filters.programme,quota:filters.quota,seatType:filters.seatType,genderPool:filters.genderPool,
        institute:filters.institute,rankList,confirmedPool:confirmed,
    },{
        programmes:[...new Set(rows.map(r=>r.programme))],institutes:[...new Set(rows.map(r=>r.institute))],
        quotas:[...new Set(rows.map(r=>r.quota))],seatTypes:[...new Set(rows.map(r=>r.seatType))],
        genderPools:[...new Set(rows.map(r=>r.genderPool))],
    });
    const complete=!!filters.programme&&!!filters.quota&&!!filters.seatType&&!!filters.genderPool;
    const compare=scopeDecision.valid&&positiveRank(rank.trim())!==null;
    return <div>
        {complete?<div className="mb-4 rounded-xl border border-line bg-blue-50 p-4">
            <p className="text-sm font-extrabold text-ink">Compare a compatible rank for this exact source pool</p>
            <p className="mt-1 text-sm text-ink-soft">Required rank list: <strong>{josaaRankListForSeatType(filters.seatType)}</strong> for {filters.seatType}. The published seat pool is not a gender identity. Confirm the official JoSAA programme, seat-type and quota eligibility before comparing.</p>
            {filters.quota!=='AI'&&!filters.institute&&<p role="status" className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-bold text-amber-900">Choose one exact institution for Home State (HS), Other State (OS), or special quota eligibility. This site does not infer your domicile or entitlement.</p>}
            <label htmlFor="jee-main-rank-list" className="mt-3 block text-sm font-bold text-ink">Your scorecard rank list</label>
            <select id="jee-main-rank-list" value={rankList} onChange={e=>{setRankList(e.target.value);setRank('');}}
                className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                <option value="">Choose the exact rank list</option>
                {JOSAA_RANK_LISTS.map(list=><option key={list} value={list}>{list}{list==='Common Rank List'?' (CRL / overall rank)':` for selected ${filters.seatType} only`}</option>)}
            </select>
            <label htmlFor="jee-main-rank" className="mt-3 block text-sm font-bold text-ink">Your compatible rank (optional)</label>
            <input id="jee-main-rank" value={rank} onChange={e=>setRank(e.target.value.slice(0,7))} inputMode="numeric" autoComplete="off"
                aria-describedby="jee-main-rank-help" className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
            <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} className="h-5 w-5 shrink-0 accent-navy-700"/>
                I checked the official eligibility and my exact rank list for this programme, quota and seat pool.
            </label>
            <p id="jee-main-rank-help" className="mt-2 text-xs text-ink-soft">Rank is compared with the observed 2026 Round 5 closing rank on the displayed page. It stays in this browser and is never sent to a server. It is not a prediction or admission guarantee.</p>
            {rank&&!compare&&<p role="status" className="mt-2 text-xs font-semibold text-amber-900">{scopeDecision.valid?'Enter a positive whole-number rank.':scopeDecision.reason}</p>}
        </div>:<p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-navy-900">Select one exact programme, quota code, seat type and official gender pool before comparing your compatible rank. You may browse source rows without personal comparison.</p>}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="JoSAA JEE Main historical rank pairs">
            {rows.map(row=>{
                const status=compare?compareExactClosingRank(rank.trim(),row.closingRankRaw):null;
                return <li key={row.scope+':'+row.sourceTableRow} className="flex min-w-0 flex-col rounded-xl border border-line bg-white p-3">
                    <h3 className="break-words text-sm font-extrabold text-ink">{row.institute}</h3>
                    <p className="mt-1 text-sm text-ink-soft">{row.programme}</p>
                    <p className="mt-2 text-xs font-semibold text-ink-soft">{row.scope} · {row.quota} · {row.seatType} · {row.genderPool}</p>
                    <dl className="mt-3 grid grid-cols-2 gap-2">
                        <div><dt className="text-xs text-ink-soft">Opening rank</dt><dd className="font-extrabold text-ink">{fmt(row.openingRankRaw)}</dd></div>
                        <div><dt className="text-xs text-ink-soft">Closing rank</dt><dd className="font-extrabold text-ink">{fmt(row.closingRankRaw)}</dd></div>
                    </dl>
                    <p className="mt-1 text-xs text-ink-soft">{row.closingRankList} · Round 5 (2026)</p>
                    {status==='at-or-better'&&<p className="mt-2 rounded-lg bg-green-50 px-2 py-1 text-xs font-bold text-green-800">At or better than historical closing rank</p>}
                    {status==='beyond'&&<p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">Beyond historical closing rank</p>}
                    <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official {row.scope} table · row {row.sourceTableRow} of {row.sourceTableRowCount} ↗</a>
                </li>;
            })}
        </ul>
    </div>;
}
