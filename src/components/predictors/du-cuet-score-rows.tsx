'use client';

import {useState} from 'react';
import {HistoricalShortlistCsvDownload} from './historical-shortlist-csv-download';
import {buildDuHistoricalShortlistCsv,DU_CSV_FILENAME} from '@/lib/clat-du-historical-shortlist-csv';
import {MAX_EXACT_COMPARISON_ROWS} from '@/lib/historical-comparison-page-size';
import {HistoricalThresholdSummary} from './historical-threshold-summary';
import {exactEvidenceNumericDraft} from '@/lib/exact-evidence-numeric-draft';
import type { DuPublicRow, DuCategory } from '@/lib/du-cuet-historical-scores';
import { compareHistoricalScore, decimalScore } from '@/lib/historical-score-comparison';

type Props={rows:DuPublicRow[];category:DuCategory;programme:string;sourceUrl:string;sourceTotal:number;collegeFilter?:string};
export function DuCuetScoreRows(props:Props) {
    return <DuCuetScopedScoreRows key={JSON.stringify([props.programme,props.category,props.sourceUrl,props.collegeFilter])} {...props}/>;
}
function DuCuetScopedScoreRows({rows,category,programme,sourceUrl,sourceTotal,collegeFilter}:Props) {
    const [score,setScore] = useState('');
    const [confirmedBasis,setConfirmedBasis] = useState(false);
    const [showMatchesOnly,setShowMatchesOnly] = useState(false);
    const validScore = decimalScore(score.trim())!==null;
    const compare = Boolean(programme) && validScore && confirmedBasis;
    const inScope=(row:DuPublicRow)=>row.programme===programme&&row.category===category&&(!collegeFilter||row.college===collegeFilter);
    const fullPool=Number.isSafeInteger(sourceTotal)&&sourceTotal>0&&sourceTotal<=MAX_EXACT_COMPARISON_ROWS&&sourceTotal===rows.length&&rows.every(inScope)&&
        new Set(rows.map(row=>row.serial)).size===rows.length&&new Set(rows.map(row=>row.college)).size===rows.length;
    const comparisons=rows.map(row=>({row,status:compare&&inScope(row)?compareHistoricalScore(score.trim(),row.score):null}));
    const matches=comparisons.filter(item=>item.status==='at-or-above').length;
    const beyond=comparisons.filter(item=>item.status==='below').length;
    const onlyMatches=compare&&fullPool&&showMatchesOnly;
    const visible=onlyMatches?comparisons.filter(item=>item.status==='at-or-above'):comparisons;
    const exportCsv=compare&&fullPool?buildDuHistoricalShortlistCsv({items:comparisons,programme,category,collegeFilter,sourceUrl,sourceTotal,confirmed:confirmedBasis}):null;
    const resetComparison=()=>{setConfirmedBasis(false);setShowMatchesOnly(false);};
    return <div>
        {programme ? <div className="mb-4 rounded-xl border border-line bg-blue-50 p-4">
            <label htmlFor="du-comparable-score" className="block font-bold text-ink">Your exact programme-specific CUET score (optional)</label>
            <input id="du-comparable-score" value={score} onChange={e=>{setScore(exactEvidenceNumericDraft(e.target.value));resetComparison();}} inputMode="decimal" autoComplete="off"
                aria-invalid={score!==''&&!validScore} aria-describedby="du-score-help" className="mt-2 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-ink focus-visible:ring-2 focus-visible:ring-navy-500" />
            <p id="du-score-help" className="mt-2 text-sm text-ink-soft">Your score stays in this browser; comparisons cover the exact reviewed pool or only the displayed rows when coverage is incomplete. This is a historical comparison, not a rank prediction or an admission offer.</p>
            {score && !validScore && <p role="status" className="mt-2 text-xs text-amber-800">Enter a signed or unsigned score with up to four whole digits and four decimal places. Oversized or malformed inputs are not compared.</p>}
            <p className="mt-3 break-words text-sm font-semibold text-ink">Selected programme: {programme} · {category} · 2026–27 Round I</p>
            <label htmlFor="du-confirm-basis" className="mt-2 flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
                <input id="du-confirm-basis" type="checkbox" checked={confirmedBasis} disabled={!validScore} onChange={e=>{setConfirmedBasis(e.target.checked);setShowMatchesOnly(false);}} className="h-5 w-5 shrink-0 focus-visible:ring-2 focus-visible:ring-navy-500"/>
                <span>I checked the official programme eligibility and confirm that my score uses the same programme, subject combination, category and scoring basis as this 2026–27 source.</span>
            </label>
            {!confirmedBasis&&validScore&&<p role="status" className="mt-2 text-xs text-ink-soft">Confirm the exact historical score basis before comparing.</p>}
            <button type="button" onClick={()=>{setScore('');resetComparison();}} className="mt-2 min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-navy-700">Clear personal input</button>
        </div> : <p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-navy-900">Select an exact programme to compare your compatible CUET score locally. Different programmes may use different subject combinations and scoring scales.</p>}
        {compare&&<HistoricalThresholdSummary fullPool={fullPool} sourceTotal={sourceTotal} displayed={rows.length} matches={matches} beyond={beyond} abstained={rows.length-matches-beyond}
            historicalLabel="DU 2026–27 Round I minimum allocation scores" matchLabel="At or above" beyondLabel="Below score"
            scopeCaveat="Only scores using the confirmed programme, subjects, category and scoring basis are compared. Blank source cells and incompatible rows are not compared."
            onlyMatches={onlyMatches} onChange={setShowMatchesOnly}/>}
        {exportCsv&&<HistoricalShortlistCsvDownload csv={exportCsv} filename={DU_CSV_FILENAME} sourceTotal={sourceTotal}/>}
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Historical minimum allocation scores">
            {visible.map(({row,status})=>{
                return <li key={row.serial} className="flex min-w-0 flex-col rounded-xl border border-line bg-card p-3">
                    <p className="break-words text-sm font-extrabold text-ink">{row.college}</p>
                    <p className="mt-1 break-words text-xs leading-relaxed text-ink-soft">{row.programme}</p>
                    <p className="mt-3 text-xs font-bold text-ink-soft">{row.category} · Round I minimum score</p>
                    <p className="mt-1 text-lg font-extrabold text-ink">{row.score===null?'Not listed':row.score}</p>
                    {status==='at-or-above' && <p className="mt-2 rounded-lg bg-green-50 px-2 py-1 text-xs font-bold text-green-800">At or above the historical score</p>}
                    {status==='below' && <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">Below the historical score</p>}
                    {compare&&status===null&&<p className="mt-2 text-xs text-ink-soft">No comparison: row is outside the selected score scope.</p>}
                    {status==='not-listed' && <p className="mt-2 text-xs text-ink-soft">No comparison: source cell is blank.</p>}
                    <a href={sourceUrl+'#page='+row.sourcePage} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official PDF · row {row.serial}, p. {row.sourcePage}{row.sourceEndPage!==row.sourcePage?'–'+row.sourceEndPage:''} ↗</a>
                </li>;
            })}
        </ul>
    </div>;
}
