'use client';

import {useState} from 'react';
import type {MccUgRound2Row} from '@/lib/mcc-neetug-round2-ranks';
import {mccUgRank,compareMccUgRank} from '@/lib/mcc-neetug-rank-comparison';
import {mccHistoricalPageSummary,type MccHistoricalPageInfo} from '@/lib/mcc-historical-page-summary';
const fmt=(n:number)=>n.toLocaleString('en-IN');
type Scope={quota:string;programme:string;category:string};
type Props={rows:MccUgRound2Row[];scope:Scope|null;sourceUrl:string;pageInfo:MccHistoricalPageInfo};
export function MccNeetUgRound2RankRows({rows,scope,sourceUrl,pageInfo}:Props){
    const [rank,setRank]=useState('');
    const [confirmed,setConfirmed]=useState(false);
    const [filterKey,setFilterKey]=useState<string|null>(null);
    const exact=scope!==null&&!!scope.quota&&!!scope.programme&&!!scope.category&&rows.length>0&&rows.every(row=>row.quota===scope.quota&&row.programme===scope.programme&&row.allottedCategory===scope.category);
    const valid=mccUgRank(rank.trim())!==null;
    const compare=exact&&confirmed&&valid;
    const statuses=compare?rows.map(row=>compareMccUgRank(rank.trim(),row.lastRank)):null;
    const summary=statuses?mccHistoricalPageSummary(statuses,pageInfo):null;
    const viewKey=JSON.stringify([scope,pageInfo]);
    const narrowed=!!summary?.complete&&filterKey===viewKey;
    const visible=rows.map((row,index)=>({row,status:statuses?.[index]??null})).filter(item=>!narrowed||item.status==='at-or-better');
    return <div className="min-w-0">
        {exact?<div className="mb-4 rounded-xl border border-navy-100 bg-navy-50 p-4">
            <h3 className="font-extrabold text-navy-900">Compatible overall-rank comparison · final Round 2 only</h3>
            <p className="mt-1 text-sm text-ink-soft">Selected exact scope: {scope?.programme} · {scope?.quota} · {scope?.category} allotted seat category. Only plain fresh and upgraded allotments in reviewed ordinary scopes are included.</p>
            <label htmlFor="mcc-ug-r2-rank" className="mt-3 block text-sm font-bold text-ink">Compatible NEET UG overall rank (optional)</label>
            <input id="mcc-ug-r2-rank" aria-describedby="mcc-ug-r2-rank-help" value={rank} inputMode="numeric" autoComplete="off" aria-invalid={!!rank&&!valid} onChange={event=>setRank(event.target.value.length>64?'Input too long':event.target.value)} className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
            <p id="mcc-ug-r2-rank-help" className="mt-2 text-xs text-ink-soft">Use the same overall examination rank represented by MCC’s Rank column, not an applicant category, state merit CW secondary rank or NRI priority. Your input stays in this browser. The full entry must be a positive whole number of up to seven digits.</p>
            <label className="mt-2 flex min-h-11 items-start gap-2 text-sm text-ink"><input type="checkbox" checked={confirmed} onChange={event=>{setConfirmed(event.target.checked);if(!event.target.checked)setFilterKey(null);}} className="mt-1 size-5 shrink-0 accent-navy-700"/>I confirm my rank uses the compatible overall examination rank list and this exact allotted quota, programme and seat category are intended.</label>
            {rank&&!valid?<p role="status" className="mt-2 text-xs font-bold text-amber-900">Invalid rank; enter a positive whole number without extra characters.</p>:null}
            {rank&&valid&&!confirmed?<p role="status" className="mt-2 text-xs text-ink-soft">Confirm the rank list and scope to compare observed allotments. This does not confirm eligibility.</p>:null}
            {compare&&summary?<section aria-label="Round 2 historical rank summary" className="mt-3 rounded-xl border border-navy-100 bg-white p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-navy-700">{summary.complete?'Complete filtered source selection':'This page only'}</p>
                <p role="status" className="mt-1 text-sm text-ink-soft">{fmt(summary.displayed)} of {fmt(pageInfo.total)} matching groups · page {pageInfo.page} of {pageInfo.pageCount}{summary.complete?' · all matching groups loaded.':' · remaining pages not compared.'}</p>
                {pageInfo.search?<p className="mt-1 text-xs text-ink-soft [overflow-wrap:anywhere]">Applied institution search: {pageInfo.search}</p>:null}
                <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <div className="rounded-lg bg-navy-50 p-3"><dt className="text-xs font-semibold text-navy-800">At or better than last observed rank</dt><dd className="mt-1 text-xl font-extrabold text-navy-800">{fmt(summary.atOrBetter)}</dd></div>
                    <div className="rounded-lg bg-amber-50 p-3"><dt className="text-xs font-semibold text-amber-900">Beyond last observed rank</dt><dd className="mt-1 text-xl font-extrabold text-amber-900">{fmt(summary.beyond)}</dd></div>
                    <div className="col-span-2 rounded-lg bg-muted p-3 sm:col-span-1"><dt className="text-xs font-semibold text-ink-soft">Not comparable</dt><dd className="mt-1 text-xl font-extrabold text-ink">{fmt(summary.notComparable)}</dd></div>
                </dl>
                <p role="status" className="sr-only">{fmt(summary.atOrBetter)} at or better, {fmt(summary.beyond)} beyond, {fmt(summary.notComparable)} not comparable.</p>
                <p className="mt-2 text-xs text-ink-soft">Counts are exact historical groups within this displayed source subset, not unique colleges, eligibility, current vacancies or admission chances.</p>
                {summary.complete?<label className="mt-2 flex min-h-11 items-center gap-2 text-sm font-bold text-ink"><input type="checkbox" checked={narrowed} onChange={event=>setFilterKey(event.target.checked?viewKey:null)} className="size-5 shrink-0 accent-navy-700"/>Show only groups at or better than last observed rank</label>:<p className="mt-2 text-xs font-bold text-ink-soft">Browse remaining pages or narrow the institution search. Full shortlist filtering is only available for a complete filtered selection.</p>}
            </section>:compare?<p role="status" className="mt-3 text-sm text-ink-soft">Page coverage summary unavailable. The individual displayed historical comparisons are not a complete filtered shortlist.</p>:null}
        </div>:<p className="mb-4 rounded-xl bg-navy-50 p-3 text-sm text-navy-900">Select exact allotted quota, programme and allotted seat category before comparing a compatible overall rank. An allotted category is not the applicant category. NRI/CW priority scopes are excluded.</p>}
        {visible.length===0&&narrowed?<div className="mb-3 rounded-xl border border-dashed border-line p-3 text-sm text-ink-soft"><p>No groups at or better in this filtered historical selection. This is not an admission outcome.</p><button type="button" onClick={()=>setFilterKey(null)} className="mt-1 min-h-11 rounded-lg border border-line px-3 font-bold text-navy-700">Show all historical groups</button></div>:null}
        <ul aria-label="MCC UG Round 2 historical observed groups" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map(({row,status})=><li key={JSON.stringify([row.quota,row.institution,row.programme,row.allottedCategory])} className="flex min-w-0 flex-col rounded-xl border border-line bg-white p-3">
                <h3 className="text-sm font-extrabold text-ink [overflow-wrap:anywhere]">{row.institution}</h3>
                <p className="mt-1 text-sm font-semibold text-ink [overflow-wrap:anywhere]">{row.programme}</p>
                <p className="mt-2 text-xs text-ink-soft">{row.quota} · {row.allottedCategory} allotted seat category</p>
                <dl className="mt-3 grid grid-cols-2 gap-2">
                    <div><dt className="text-xs text-ink-soft">First observed rank</dt><dd className="font-extrabold text-ink">{fmt(row.firstRank)}</dd></div>
                    <div><dt className="text-xs text-ink-soft">Last observed rank</dt><dd className="font-extrabold text-ink">{fmt(row.lastRank)}</dd></div>
                    <div><dt className="text-xs text-ink-soft">Fresh allotments</dt><dd className="font-bold text-ink">{fmt(row.freshAllotmentCount)}</dd></div>
                    <div><dt className="text-xs text-ink-soft">Upgraded allotments</dt><dd className="font-bold text-ink">{fmt(row.upgradedCount)}</dd></div>
                </dl>
                <p className="mt-2 text-xs text-ink-soft">Observed records in included Round 2 statuses only; not current vacancies or enrolments.</p>
                {status==='at-or-better'?<p className="mt-2 rounded-lg bg-navy-50 p-2 text-xs font-bold text-navy-800">At or better than last observed rank</p>:null}
                {status==='beyond'?<p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-bold text-amber-900">Beyond last observed rank</p>:null}
                {status==='invalid'?<p className="mt-2 text-xs font-bold text-ink-soft">Not comparable to reported rank</p>:null}
                <div className="mt-auto flex flex-wrap gap-x-3">
                    <a href={sourceUrl+'#page='+row.firstPage} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">First source p. {row.firstPage} ↗</a>
                    {row.lastPage!==row.firstPage?<a href={sourceUrl+'#page='+row.lastPage} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Last source p. {row.lastPage} ↗</a>:null}
                </div>
            </li>)}
        </ul>
    </div>;
}
