'use client';

import {useState} from 'react';
import {HistoricalShortlistCsvDownload} from './historical-shortlist-csv-download';
import {buildClatHistoricalShortlistCsv,CLAT_UG_CSV_FILENAME,CLAT_PG_CSV_FILENAME} from '@/lib/clat-du-historical-shortlist-csv';
import {MAX_EXACT_COMPARISON_ROWS} from '@/lib/historical-comparison-page-size';
import {HistoricalThresholdSummary} from './historical-threshold-summary';
import {exactEvidenceNumericDraft} from '@/lib/exact-evidence-numeric-draft';
import type {ClatRankRow} from '@/lib/clat-historical-ranks';
import {compareClatScopedRank,validClatRank,clatCategoryScopeSelected,clatComparisonScopeKey,type ClatComparisonMetric,type ClatComparisonScope} from '@/lib/clat-rank-comparison';

const rankLabel=(rank:string|null)=>rank==='**'?'** (deemed fulfilled)':rank==='-'?'— (issuer dash)':rank===null?'Not listed':Number(rank).toLocaleString('en-IN');
type Props={rows:ClatRankRow[];reservation:string;entryId:number|null;edition:'UG'|'PG';sourceTotal:number};
export function ClatScopedRankSummaryRows(props:Props){
    return <ClatScopedRankSummary key={props.edition+clatComparisonScopeKey(props)} {...props}/>;
}
function ClatScopedRankSummary({rows,reservation,entryId,edition,sourceTotal}:Props){
    const [rank,setRank]=useState('');
    const [metric,setMetric]=useState<ClatComparisonMetric>('air');
    const [confirmedBasis,setConfirmedBasis]=useState(false);
    const [confirmedAirExport,setConfirmedAirExport]=useState(false);
    const [showMatchesOnly,setShowMatchesOnly]=useState(false);
    const scope:ClatComparisonScope={entryId,reservation};
    const categoryAvailable=clatCategoryScopeSelected(scope);
    const validRank=validClatRank(rank.trim())!==null;
    const selectedProgramme=rows.find(row=>row.entryId===entryId)?.programme;
    const compare=Boolean(reservation)&&validRank&&(metric==='air'||categoryAvailable&&confirmedBasis);
    const inScope=(row:ClatRankRow)=>row.type+'|'+row.reservation===reservation&&(entryId===null||row.entryId===entryId);
    const fullPool=Number.isSafeInteger(sourceTotal)&&sourceTotal>0&&sourceTotal<=MAX_EXACT_COMPARISON_ROWS&&sourceTotal===rows.length&&rows.every(inScope)&&
        new Set(rows.map(row=>row.entryId)).size===rows.length;
    const comparisons=rows.map(row=>({row,status:compare?compareClatScopedRank(rank.trim(),row,metric,scope,confirmedBasis):null}));
    const matches=comparisons.filter(item=>item.status==='at-or-better').length;
    const beyond=comparisons.filter(item=>item.status==='beyond').length;
    const onlyMatches=compare&&fullPool&&showMatchesOnly;
    const visible=onlyMatches?comparisons.filter(item=>item.status==='at-or-better'):comparisons;
    const exportConfirmed=metric==='air'?confirmedAirExport:confirmedBasis;
    const exportCsv=compare&&fullPool&&exportConfirmed?buildClatHistoricalShortlistCsv({items:comparisons,scope,edition,metric,sourceTotal,confirmed:true}):null;
    const resetComparison=()=>{setConfirmedBasis(false);setConfirmedAirExport(false);setShowMatchesOnly(false);};
    return <div>
        {reservation ? <div className="mb-4 rounded-xl border border-line bg-blue-50 p-4">
            <label htmlFor="clat-rank-kind" className="block text-sm font-bold text-ink">Choose exact rank type</label>
            <select id="clat-rank-kind" value={metric} onChange={e=>{setMetric(e.target.value==='categoryRank'&&categoryAvailable?'categoryRank':'air');setRank('');resetComparison();}}
                className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                <option value="air">CLAT {edition} All India Rank (AIR)</option><option value="categoryRank" disabled={!categoryAvailable}>Exact reservation category rank{!categoryAvailable?" — select one programme/list":""}</option>
            </select>
            {!categoryAvailable?<p className="mt-2 text-xs leading-relaxed text-ink-soft">Category rank comparison requires one exact university/programme list. A shared reservation label does not establish a common category-rank list across institutions. AIR comparison remains available for the selected reservation.</p>:null}
            {metric==='categoryRank'?<div className="mt-3 rounded-xl border border-line bg-white p-3">
                <p className="text-sm font-semibold text-ink">Exact programme/list: {selectedProgramme??'Selected source list'}</p>
                <label htmlFor="clat-match-category-basis" className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold text-ink">
                    <input id="clat-match-category-basis" type="checkbox" checked={confirmedBasis} onChange={e=>{setConfirmedBasis(e.target.checked);setShowMatchesOnly(false);}} className="h-5 w-5 shrink-0 focus-visible:ring-2 focus-visible:ring-navy-500"/>
                    <span>I checked the issuer source and my rank uses the same category-rank list for this exact programme/list and reservation.</span>
                </label>
                {!confirmedBasis?<p role="status" className="mt-1 text-xs text-ink-soft">Confirm the same rank basis before comparing category ranks.</p>:null}
            </div>:null}
            <label htmlFor="clat-local-rank" className="mt-3 block text-sm font-bold text-ink">Your compatible {metric==='air'?'AIR':'exact category rank'} (optional)</label>
            <input id="clat-local-rank" value={rank} onChange={e=>{setRank(exactEvidenceNumericDraft(e.target.value));resetComparison();}} inputMode="numeric" autoComplete="off"
                aria-invalid={rank!==''&&!validRank} aria-describedby="clat-rank-help" className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
            <p id="clat-rank-help" className="mt-2 text-sm text-ink-soft">Use the corresponding rank from the same category and counselling scope. AIR and category rank are not interchangeable. This comparison runs locally; the tool does not save or submit your rank. Comparisons cover the reviewed exact pool, or only the displayed rows when coverage is incomplete.</p>
            {rank&&!validRank&&<p role="status" className="mt-2 text-xs font-semibold text-amber-800">Enter a positive whole-number rank of up to seven digits.</p>}
        </div>:<p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-navy-900">Select one exact vertical or horizontal reservation to compare rank with matching historic rows. Different state, domicile and horizontal reservation categories are not combined.</p>}
        {compare&&<HistoricalThresholdSummary fullPool={fullPool} sourceTotal={sourceTotal} displayed={rows.length} matches={matches} beyond={beyond} abstained={rows.length-matches-beyond}
            historicalLabel={`CLAT 2026 ${edition} First Provisional Allotment List ${metric==='air'?'AIR':'category rank'}`}
            matchLabel="At or better" beyondLabel="Beyond cutoff" scopeCaveat="The same printed reservation label does not establish eligibility at different institutions. Issuer markers, blank or dash ranks and incompatible rows are not compared."
            onlyMatches={onlyMatches} onChange={setShowMatchesOnly}/>}
        {compare&&fullPool&&metric==='air'&&<div className="mb-4 rounded-xl border border-line bg-white p-3">
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
                <input type="checkbox" checked={confirmedAirExport} onChange={e=>setConfirmedAirExport(e.target.checked)} className="h-5 w-5 shrink-0 focus-visible:ring-2 focus-visible:ring-navy-500"/>
                I checked that my AIR is compatible with this CLAT {edition} source and exact reservation scope before exporting.
            </label>
        </div>}
        {exportCsv&&<HistoricalShortlistCsvDownload csv={exportCsv} filename={edition==='UG'?CLAT_UG_CSV_FILENAME:CLAT_PG_CSV_FILENAME} sourceTotal={sourceTotal}/>}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label={`Official CLAT ${edition} historical cutoff rows`}>
            {visible.map(({row,status})=>{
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
                    {compare&&status===null&&<p className="mt-2 text-xs text-ink-soft">No comparison: row is outside the selected rank scope.</p>}
                    {(status==='not-listed'||status==='deemed-fulfilled')&&<p className="mt-2 text-xs text-ink-soft">No numeric cutoff for this metric; no comparison.</p>}
                    <a href={row.sourceUrl+'#page='+row.sourcePage} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official cutoff summary · p. {row.sourcePage} ↗</a>
                </li>;
            })}
        </ul>
    </div>;
}
