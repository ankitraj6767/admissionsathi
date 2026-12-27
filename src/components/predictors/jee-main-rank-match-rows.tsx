'use client';

import {useState} from 'react';
import {exactEvidenceNumericDraft} from '@/lib/exact-evidence-numeric-draft';
import {buildJeeHistoricalShortlistCsv,downloadJeeHistoricalShortlistCsv} from '@/lib/jee-main-historical-shortlist-csv';
import type {JeeMainRankRow,JeeFilters} from '@/lib/jee-main-round5-ranks';
import {JOSAA_RANK_LISTS,validateJosaaRankScope,josaaRankListForSeatType,positiveRank,compareExactClosingRank} from '@/lib/source-native-rank-scope';
const fmt=(value:string)=>positiveRank(value)===null?'Not comparable':Number(value).toLocaleString('en-IN');

type Props={rows:JeeMainRankRow[];filters:JeeFilters;sourceUrl:string;sourceTotal:number};

export function JeeMainRankMatchRows(props:Props){
    const {filters,sourceUrl}=props;
    return <JeeMainScopedRankMatchRows key={JSON.stringify([sourceUrl,filters.scope,filters.programme,filters.institute,filters.quota,filters.seatType,filters.genderPool,filters.invalid])} {...props}/>;
}

function JeeMainScopedRankMatchRows({rows,filters,sourceUrl,sourceTotal}:Props){
    const [rankList,setRankList]=useState('');
    const [rank,setRank]=useState('');
    const [confirmed,setConfirmed]=useState(false);
    const [showMatchesOnly,setShowMatchesOnly]=useState(false);
    const [exportFeedback,setExportFeedback]=useState('');
    const expectedList=josaaRankListForSeatType(filters.seatType);
    const matchesScope=(row:JeeMainRankRow)=>
        !filters.invalid&&(!filters.scope||row.scope===filters.scope)&&
        (!filters.institute||row.institute===filters.institute)&&row.programme===filters.programme&&
        row.quota===filters.quota&&row.seatType===filters.seatType&&row.genderPool===filters.genderPool&&
        expectedList!==null&&row.openingRankList===expectedList&&row.closingRankList===expectedList;
    const exactRows=rows.filter(matchesScope);
    const scopeDecision=validateJosaaRankScope({
        year:2026,round:5,programme:filters.programme,quota:filters.quota,seatType:filters.seatType,genderPool:filters.genderPool,
        institute:filters.institute,rankList,confirmedPool:true,
    },{
        programmes:[...new Set(exactRows.map(r=>r.programme))],institutes:[...new Set(exactRows.map(r=>r.institute))],
        quotas:[...new Set(exactRows.map(r=>r.quota))],seatTypes:[...new Set(exactRows.map(r=>r.seatType))],
        genderPools:[...new Set(exactRows.map(r=>r.genderPool))],
    });
    const complete=!filters.invalid&&!!filters.programme&&!!filters.quota&&!!filters.seatType&&!!filters.genderPool;
    const validRank=positiveRank(rank.trim())!==null;
    const canConfirm=complete&&scopeDecision.valid&&validRank;
    const compare=canConfirm&&confirmed;
    // The server's filtered count, not just this page's row count, determines
    // whether a shortlist can represent the whole reviewed source pool.
    const fullPool=Number.isSafeInteger(sourceTotal)&&sourceTotal>0&&
        sourceTotal===rows.length&&exactRows.length===rows.length&&
        new Set(rows.map(row=>JSON.stringify([row.scope,row.institute]))).size===rows.length&&
        new Set(rows.map(row=>JSON.stringify([row.scope,row.sourceTableRow]))).size===rows.length;
    const comparisons=rows.map(row=>({
        row,
        status:compare&&matchesScope(row)?compareExactClosingRank(rank.trim(),row.closingRankRaw):null,
    }));
    const matches=compare?comparisons.filter(item=>item.status==='at-or-better').length:0;
    const beyond=compare?comparisons.filter(item=>item.status==='beyond').length:0;
    const abstained=compare?comparisons.length-matches-beyond:0;
    const onlyMatches=compare&&fullPool&&showMatchesOnly;
    const visibleComparisons=onlyMatches?comparisons.filter(item=>item.status==='at-or-better'):comparisons;
    const exportCsv=compare&&fullPool?buildJeeHistoricalShortlistCsv({
        items:comparisons,filters,sourceUrl,sourceTotal,confirmed:true,
    }):null;
    const resetComparison=()=>{setConfirmed(false);setShowMatchesOnly(false);setExportFeedback('');};
    const download=()=>{
        if(!exportCsv)return;
        try{
            if(downloadJeeHistoricalShortlistCsv(exportCsv))setExportFeedback('Historical source CSV download started.');
        }catch{
            setExportFeedback('The browser could not start the download. Please try again.');
        }
    };
    return <div>
        {complete?<div className="mb-4 rounded-xl border border-line bg-blue-50 p-4">
            <p className="text-sm font-extrabold text-ink">Compare a compatible rank for this exact source pool</p>
            <p className="mt-1 break-words text-sm font-semibold text-ink">2026 Round 5 · {filters.programme} · {filters.quota} · {filters.seatType} · {filters.genderPool}{filters.institute?' · '+filters.institute:filters.scope?' · '+filters.scope:''}</p>
            <p className="mt-1 text-sm text-ink-soft">Required rank list: <strong>{josaaRankListForSeatType(filters.seatType)}</strong> for {filters.seatType}. The published seat pool is not a gender identity. Confirm the official JoSAA programme, seat-type and quota eligibility before comparing.</p>
            {filters.quota!=='AI'&&!filters.institute&&<p role="status" className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-bold text-amber-900">Choose one exact institution for Home State (HS), Other State (OS), or special quota eligibility. This site does not infer your domicile or entitlement.</p>}
            <label htmlFor="jee-main-rank-list" className="mt-3 block text-sm font-bold text-ink">Your scorecard rank list</label>
            <select id="jee-main-rank-list" value={rankList} onChange={e=>{setRankList(e.target.value);setRank('');resetComparison();}}
                className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                <option value="">Choose the exact rank list</option>
                {JOSAA_RANK_LISTS.map(list=><option key={list} value={list}>{list}{list==='Common Rank List'?' (CRL / overall rank)':` (must match selected ${filters.seatType})`}</option>)}
            </select>
            <label htmlFor="jee-main-rank" className="mt-3 block text-sm font-bold text-ink">Your compatible rank (optional)</label>
            <input id="jee-main-rank" value={rank} onChange={e=>{setRank(exactEvidenceNumericDraft(e.target.value));resetComparison();}} inputMode="numeric" autoComplete="off"
                aria-invalid={rank!==''&&!validRank} aria-describedby="jee-main-rank-help" className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
            <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-ink">
                <input type="checkbox" checked={confirmed&&canConfirm} disabled={!canConfirm} onChange={e=>{setConfirmed(e.target.checked);setShowMatchesOnly(false);setExportFeedback('');}} className="h-5 w-5 shrink-0 accent-navy-700"/>
                I checked the official eligibility and my exact rank list for this programme, quota and seat pool.
            </label>
            <p id="jee-main-rank-help" className="mt-2 text-xs text-ink-soft">Only the compatible scorecard rank is compared with the observed 2026 Round 5 closing rank in the reviewed source pool (or the displayed page if coverage is incomplete). Marks, percentiles and unrelated rank lists are not converted. It stays in this browser and is never sent to a server. It is not a prediction or admission guarantee.</p>
            {rank&&!validRank&&<p role="status" className="mt-2 text-xs font-semibold text-amber-900">Enter a positive whole-number rank of up to seven digits. Malformed or oversized input is not compared.</p>}
            {rank&&validRank&&!scopeDecision.valid&&<p role="status" className="mt-2 text-xs font-semibold text-amber-900">{scopeDecision.reason}</p>}
            {canConfirm&&!confirmed&&<p role="status" className="mt-2 text-xs text-ink-soft">Confirm the exact rank list and official allocation scope before comparing.</p>}
            <button type="button" onClick={()=>{setRankList('');setRank('');resetComparison();}} className="mt-2 min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-navy-700">Clear personal inputs</button>
        </div>:<p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-navy-900">Select one exact programme, quota code, seat type and official gender pool before comparing your compatible rank. You may browse source rows without personal comparison.</p>}
        {compare&&<section className="mb-4 rounded-2xl border border-line bg-card p-4" aria-labelledby="jee-historical-shortlist-heading">
            <h3 id="jee-historical-shortlist-heading" className="text-lg font-extrabold text-ink">{fullPool?'Your historical college shortlist':'Historical comparison on this page'}</h3>
            <p role="status" className="mt-2 text-sm text-ink-soft">{fullPool
                ? `All ${sourceTotal} reviewed rows in this exact source pool have been checked. This is selected JoSAA coverage, not every college nationally.`
                : sourceTotal!==rows.length? `Only ${rows.length} displayed rows are checked; the server returned ${sourceTotal} matching source records. This is not a complete shortlist.`
                : 'The displayed source rows do not establish a unique, exact source pool. This is not a complete shortlist.'}</p>
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[[sourceTotal,'Reviewed pool rows'],[matches,'At or better'],[beyond,'Beyond cutoff'],[abstained,'No comparison']].map(([count,label])=>
                    <div key={label} className="rounded-xl bg-muted p-3"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 text-xl font-extrabold text-ink">{count}</dd></div>)}
            </dl>
            <p className="mt-3 text-sm text-ink-soft">The shortlist is a comparison against recorded 2026 Round 5 closing ranks only. A matching rank does not establish current eligibility, a seat offer, or admission odds. A row outside the reviewed source is not assessed.</p>
            {exportCsv&&<div className="mt-3 rounded-xl border border-line bg-muted p-3">
                <button type="button" onClick={download} aria-describedby="jee-historical-csv-help" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white focus-visible:ring-2 focus-visible:ring-navy-500">
                    Download full reviewed pool CSV ({sourceTotal})
                </button>
                <p id="jee-historical-csv-help" className="mt-2 text-xs leading-relaxed text-ink-soft">Includes all reviewed source rows, even when showing matches only, plus the confirmed historical comparison labels. Your entered rank is not included; the labels can still reveal a relative range. Save or share the file only if you choose.</p>
                {exportFeedback&&<p role="status" className="mt-2 text-xs font-semibold text-ink">{exportFeedback}</p>}
            </div>}
            {fullPool&&<div role="group" aria-label="Historical shortlist rows" className="mt-3 flex flex-wrap gap-2">
                <button type="button" aria-pressed={!onlyMatches} onClick={()=>setShowMatchesOnly(false)} className={`min-h-11 rounded-xl border border-line px-3 text-sm font-bold ${!onlyMatches?'bg-navy-700 text-white':'bg-white text-navy-700'}`}>All reviewed rows ({sourceTotal})</button>
                <button type="button" aria-pressed={onlyMatches} onClick={()=>setShowMatchesOnly(true)} className={`min-h-11 rounded-xl border border-line px-3 text-sm font-bold ${onlyMatches?'bg-navy-700 text-white':'bg-white text-navy-700'}`}>At or better ({matches})</button>
            </div>}
        </section>}
        {onlyMatches&&visibleComparisons.length===0&&<p role="status" className="mb-4 rounded-xl bg-muted p-3 text-sm text-ink-soft">No reviewed closing rank meets this historical threshold. This does not establish your current admission eligibility or chances. Choose All reviewed rows to inspect the source records.</p>}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="JoSAA JEE Main historical rank pairs">
            {visibleComparisons.map(({row,status})=>{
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
                    {compare&&(status===null||status==='not-comparable')&&<p className="mt-2 text-xs text-ink-soft">No comparison: row is outside the selected rank-list scope or has no valid closing rank.</p>}
                    {status==='beyond'&&<p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">Beyond historical closing rank</p>}
                    <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official {row.scope} table · row {row.sourceTableRow} of {row.sourceTableRowCount} ↗</a>
                </li>;
            })}
        </ul>
    </div>;
}
