'use client';

import {useState} from 'react';
import type {SecondStrayRankRow} from '@/lib/mcc-neetug-second-special-stray';
import {mccUgRank,compareMccUgRank} from '@/lib/mcc-neetug-rank-comparison';

const fmt=(n:number)=>n.toLocaleString('en-IN');
type Props={ rows:SecondStrayRankRow[];sourceUrl:string };
export function MccNeetUgSecondSpecialStrayView({rows,sourceUrl}:Props){
    const [quota,setQuota]=useState('');
    const [category,setCategory]=useState('');
    const [search,setSearch]=useState('');
    const [rank,setRank]=useState('');
    const [confirmed,setConfirmed]=useState(false);
    const [matchesOnly,setMatchesOnly]=useState(false);
    const quotas=Array.from(new Set(rows.map(row=>row.quota))).sort();
    const categories=Array.from(new Set(rows.filter(row=>!quota||row.quota===quota).map(row=>row.allottedCategory))).sort();
    const filtered=rows.filter(row=>(!quota||row.quota===quota)&&(!category||row.allottedCategory===category)&&
        row.institution.toLocaleLowerCase('en-IN').includes(search.trim().toLocaleLowerCase('en-IN')));
    const exactScope=!!quota&&!!category&&filtered.length>0&&filtered.every(row=>row.quota===quota&&row.allottedCategory===category&&row.programme==='MBBS');
    const validRank=mccUgRank(rank.trim())!==null;
    const compare=exactScope&&confirmed&&validRank;
    const comparisons=filtered.map(row=>({row,status:compare?compareMccUgRank(rank.trim(),row.lastRank):null}));
    const matched=comparisons.filter(item=>item.status==='at-or-better').length;
    const beyond=comparisons.filter(item=>item.status==='beyond').length;
    const narrowed=compare&&matchesOnly;
    const displayed=comparisons.filter(item=>!narrowed||item.status==='at-or-better');
    const resetRank=()=>{setRank('');setConfirmed(false);setMatchesOnly(false);};

    return <section aria-labelledby="second-stray-explorer" className="min-w-0 rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
        <h2 id="second-stray-explorer" className="text-xl font-extrabold text-ink">Explore exact second special stray groups</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">All observed groups in this source are MBBS. Select an exact source quota and allotted seat category. Options narrow to combinations actually present in this final result; they are not eligibility criteria.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <label className="min-w-0 text-sm font-bold text-ink">Allotted quota
                <select value={quota} onChange={event=>{setQuota(event.target.value);setCategory('');resetRank();}} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                    <option value="">All source quotas</option>{quotas.map(value=><option key={value} value={value}>{value}</option>)}
                </select>
            </label>
            <label className="min-w-0 text-sm font-bold text-ink">Allotted seat category
                <select value={category} onChange={event=>{setCategory(event.target.value);resetRank();}} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                    <option value="">All source categories</option>{categories.map(value=><option key={value} value={value}>{value}</option>)}
                </select>
            </label>
            <label className="min-w-0 text-sm font-bold text-ink">Institution name
                <input value={search} onChange={event=>{setSearch(event.target.value.slice(0,80));setMatchesOnly(false);}} maxLength={80} placeholder="Filter source labels" className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
            </label>
        </div>
        <p role="status" className="mt-3 text-sm font-semibold text-ink-soft">{fmt(filtered.length)} of {fmt(rows.length)} exact source groups match the current filters · all matching groups loaded.</p>
        <button type="button" onClick={()=>{setQuota('');setCategory('');setSearch('');resetRank();}} className="mt-1 min-h-11 rounded-lg px-2 text-sm font-bold text-navy-700 underline">Reset all filters</button>
        {exactScope?<div className="mt-3 rounded-xl border border-navy-100 bg-navy-50 p-4">
            <h3 className="font-extrabold text-navy-900">Historical rank comparison · this round only</h3>
            <p className="mt-1 text-sm text-ink-soft">Selected scope: MBBS · {quota} · {category} allotted seat category. Check the overall examination rank corresponding to MCC’s reported Rank column (not a category or state rank).</p>
            <label htmlFor="mcc-second-stray-rank" className="mt-3 block text-sm font-bold text-ink">Compatible NEET UG overall rank (optional)</label>
            <input id="mcc-second-stray-rank" value={rank} inputMode="numeric" autoComplete="off" aria-invalid={!!rank&&!validRank} onChange={event=>setRank(event.target.value.length>64?'Input too long':event.target.value)} className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
            <p className="mt-2 text-xs text-ink-soft">The full entry must be a positive whole-number rank of up to seven digits. Your input stays in this browser.</p>
            <label className="mt-2 flex min-h-11 items-start gap-2 text-sm text-ink"><input type="checkbox" checked={confirmed} onChange={event=>{setConfirmed(event.target.checked);if(!event.target.checked)setMatchesOnly(false);}} className="mt-1 size-5 shrink-0 accent-navy-700"/>I confirm my rank uses the compatible overall examination rank list and that this exact quota and allotted seat category are intended.</label>
            {rank&&!validRank?<p role="status" className="mt-2 text-sm font-semibold text-amber-900">Invalid rank. Enter a positive whole number without extra characters.</p>:null}
            {compare?<div className="mt-3 rounded-xl border border-navy-100 bg-white p-3">
                <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Complete filtered source selection</p>
                <dl className="mt-2 grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-navy-50 p-3"><dt className="text-xs font-semibold text-navy-800">At or better than last observed rank</dt><dd className="mt-1 text-xl font-extrabold text-navy-800">{fmt(matched)}</dd></div>
                    <div className="rounded-lg bg-amber-50 p-3"><dt className="text-xs font-semibold text-amber-900">Beyond last observed rank</dt><dd className="mt-1 text-xl font-extrabold text-amber-900">{fmt(beyond)}</dd></div>
                </dl>
                <p role="status" className="sr-only">{fmt(matched)} at or better, {fmt(beyond)} beyond, {fmt(filtered.length-matched-beyond)} not comparable.</p>
                <p className="mt-2 text-xs text-ink-soft">Not comparable: {fmt(filtered.length-matched-beyond)}. These are observed historical groups, not eligibility or admission chances.</p>
                <label className="mt-1 flex min-h-11 items-center gap-2 text-sm font-semibold text-ink"><input type="checkbox" checked={narrowed} onChange={event=>setMatchesOnly(event.target.checked)} className="size-5 shrink-0 accent-navy-700"/>Show only groups at or better than last observed rank</label>
            </div>:null}
        </div>:<p className="mt-2 rounded-xl bg-navy-50 p-3 text-sm text-navy-900">Select both an exact allotted quota and allotted seat category to compare a compatible overall rank. A candidate category is not the allotted seat category.</p>}
        {displayed.length===0?<p role="status" className="mt-4 rounded-xl border border-dashed border-line p-4 text-sm text-ink-soft">{narrowed?'No groups are at or better than the last observed rank in these filtered historical results. Clear the comparison filter to see all matching groups.':'No source group matches these filters. Changing a filter may reveal other source groups; this is not a vacancy statement.'}</p>:null}
        <ul aria-label="Second special stray historical allotment groups" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {displayed.map(({row,status})=><li key={JSON.stringify([row.quota,row.institution,row.allottedCategory])} className="flex min-w-0 flex-col rounded-xl border border-line bg-white p-3">
                <h3 className="text-sm font-extrabold text-ink [overflow-wrap:anywhere]">{row.institution}</h3>
                <p className="mt-1 text-xs font-semibold text-ink-soft">MBBS · {row.quota} · {row.allottedCategory} allotted category</p>
                <dl className="mt-3 grid grid-cols-2 gap-2">
                    <div><dt className="text-xs text-ink-soft">First observed rank</dt><dd className="font-extrabold text-ink">{fmt(row.firstRank)}</dd></div>
                    <div><dt className="text-xs text-ink-soft">Last observed rank</dt><dd className="font-extrabold text-ink">{fmt(row.lastRank)}</dd></div>
                </dl>
                <p className="mt-2 text-xs text-ink-soft">{fmt(row.allotmentCount)} observed allotment record{row.allotmentCount===1?'':'s'} · not current vacancies or enrolments.</p>
                {status==='at-or-better'?<p className="mt-2 rounded-lg bg-navy-50 p-2 text-xs font-bold text-navy-800">At or better than last observed rank</p>:null}
                {status==='beyond'?<p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-bold text-amber-900">Beyond last observed rank</p>:null}
                {status==='invalid'?<p className="mt-2 text-xs font-bold text-ink-soft">Not comparable to reported rank</p>:null}
                <div className="mt-auto flex flex-wrap gap-x-3">
                    <a href={sourceUrl+'#page='+row.firstPage} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">First source p. {row.firstPage} ↗<span className="sr-only"> {row.institution}</span></a>
                    {row.lastPage!==row.firstPage?<a href={sourceUrl+'#page='+row.lastPage} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Last source p. {row.lastPage} ↗<span className="sr-only"> {row.institution}</span></a>:null}
                </div>
            </li>)}
        </ul>
    </section>;
}
