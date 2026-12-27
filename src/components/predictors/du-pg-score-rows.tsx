'use client';

import {useState} from 'react';
import {DU_PG_PROGRAMMES,duPgScoreUnits,compareDuPgScore,type DuPgFilters,type DuPgScoreRow} from '@/lib/du-pg-score-comparison';
type Props={rows:DuPgScoreRow[];filters:DuPgFilters;sourceTotal:number;sourceUrl:string;boiUrl:string};
export function DuPgScoreRows(props:Props){
    return <ScopedRows key={JSON.stringify([props.filters.programme,props.filters.category,props.filters.department,props.sourceUrl])} {...props}/>;
}
function ScopedRows({rows,filters,sourceTotal,sourceUrl,boiUrl}:Props){
    const [score,setScore]=useState('');
    const [confirmed,setConfirmed]=useState(false);
    const [matchesOnly,setMatchesOnly]=useState(false);
    const programme=DU_PG_PROGRAMMES.find(item=>item.label===filters.programme);
    const complete=Boolean(programme&&filters.category&&!filters.invalid);
    const valid=duPgScoreUnits(score.trim())!==null;
    const compare=complete&&valid&&confirmed;
    const inScope=(row:DuPgScoreRow)=>row.programme===programme?.label&&row.paper===programme?.paper&&row.boiPage===programme?.boiPage&&row.category===filters.category&&(!filters.department||row.department===filters.department);
    const fullPool=Number.isSafeInteger(sourceTotal)&&sourceTotal>0&&sourceTotal===rows.length&&rows.every(inScope)&&
        new Set(rows.map(row=>row.serial)).size===rows.length&&new Set(rows.map(row=>row.department)).size===rows.length;
    const compared=rows.map(row=>({row,status:compare?compareDuPgScore(score.trim(),row,filters,confirmed):null}));
    const matches=compared.filter(item=>item.status==='at-or-above').length;
    const below=compared.filter(item=>item.status==='below').length;
    const abstained=compare?rows.length-matches-below:0;
    const showMatches=compare&&fullPool&&matchesOnly;
    const displayed=showMatches?compared.filter(item=>item.status==='at-or-above'):compared;
    const reset=()=>{setConfirmed(false);setMatchesOnly(false);};
    return <div>
        {complete&&programme?<div className="mb-4 rounded-xl border border-line bg-blue-50 p-4">
            <h3 className="text-lg font-extrabold text-ink">Compare your exact programme allocation score</h3>
            <p className="mt-2 break-words text-sm font-semibold text-ink">{programme.label} · {programme.paper} · {filters.category} · 2026–27 Round I</p>
            <a href={boiUrl+'#page='+programme.boiPage} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Verify programme eligibility and CUET paper in the official bulletin ↗</a>
            <label htmlFor="du-pg-personal-score" className="mt-2 block text-sm font-bold text-ink">Your compatible 2026 CUET PG score (optional)</label>
            <input id="du-pg-personal-score" value={score} onChange={e=>{setScore(e.target.value.length<=64?e.target.value:'[Input too long]');reset();}} inputMode="decimal" autoComplete="off"
                aria-invalid={score!==''&&!valid} aria-describedby="du-pg-score-help" className="mt-1 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
            <p id="du-pg-score-help" className="mt-2 text-xs text-ink-soft">Only the same official programme-specific score basis is supported (nominal single-paper range −75 to 300). No rank, percentile, undergraduate score or another paper is converted. Your score stays in browser memory.</p>
            {score!==''&&!valid&&<p role="status" className="mt-2 text-sm text-amber-900">Enter a compatible signed decimal score between −75 and 300. Malformed or unsupported values are not compared.</p>}
            <label className="mt-3 flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
                <input type="checkbox" checked={confirmed} disabled={!valid} onChange={e=>{setConfirmed(e.target.checked);setMatchesOnly(false);}} className="h-5 w-5 shrink-0 focus-visible:ring-2 focus-visible:ring-navy-500"/>
                I verified the same 2026 paper code, exact C1/C2 admission category and programme-specific score basis in DU’s rules. Eligibility is not inferred by this tool.
            </label>
            <button type="button" onClick={()=>{setScore('');reset();}} className="mt-2 min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700">Clear personal score</button>
        </div>:<p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-ink-soft">Choose one exact programme and admission category to compare compatible scores. Different papers, C1/C2 lists and social categories are not combined.</p>}
        {compare&&<section aria-labelledby="du-pg-history-summary" className="mb-4 rounded-xl border border-line bg-card p-4">
            <h3 id="du-pg-history-summary" className="text-lg font-bold text-ink">{fullPool?'Historical score shortlist':'Historical comparison on this page'}</h3>
            <p role="status" className="mt-2 text-sm text-ink-soft">{fullPool?`All ${sourceTotal} reviewed exact programme/category rows checked.`:`Only ${rows.length} displayed rows are checked out of ${sourceTotal} filtered source records; this is not a complete shortlist.`} This is a historical numerical comparison, not a current offer or admission chance.</p>
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[[sourceTotal,'Reviewed rows'],[matches,'At or above'],[below,'Below score'],[abstained,'No comparison']].map(([number,label])=><div key={label} className="rounded-xl bg-muted p-3"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 text-xl font-extrabold text-ink">{number}</dd></div>)}
            </dl>
            {fullPool&&<div role="group" aria-label="Historical shortlist rows" className="mt-3 flex flex-wrap gap-2">
                <button type="button" aria-pressed={!showMatches} onClick={()=>setMatchesOnly(false)} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700">All reviewed ({sourceTotal})</button>
                <button type="button" aria-pressed={showMatches} onClick={()=>setMatchesOnly(true)} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700">At or above ({matches})</button>
            </div>}
        </section>}
        {showMatches&&displayed.length===0&&<p role="status" className="mb-4 rounded-xl bg-muted p-3 text-sm text-ink-soft">No reviewed historical score meets this threshold. That does not establish current eligibility or admission chances.</p>}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Official DU postgraduate minimum allocation scores">
            {displayed.map(({row,status})=><li key={row.serial} className="min-w-0 rounded-xl border border-line bg-white p-3">
                <h3 className="break-words text-sm font-extrabold text-ink">{row.department}</h3>
                <p className="mt-1 break-words text-xs text-ink-soft">{row.programme}</p>
                <p className="mt-2 text-xs font-bold text-navy-700">{row.category} · {row.paper}</p>
                <p className="mt-1 text-xl font-extrabold text-ink">{row.score}</p>
                <p className="text-xs text-ink-soft">2026–27 Round I minimum allocation score</p>
                {status==='at-or-above'&&<p className="mt-2 rounded-lg bg-green-50 px-2 py-1 text-xs font-bold text-green-800">At or above the historical score</p>}
                {status==='below'&&<p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">Below the historical score</p>}
                {status==='not-comparable'&&<p className="mt-2 text-xs text-ink-soft">No comparison: incompatible source scope.</p>}
                <a className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline" href={sourceUrl+'#page='+row.sourcePage} target="_blank" rel="noopener noreferrer">Official PDF · row {row.serial}, p. {row.sourcePage} ↗</a>
            </li>)}
        </ul>
    </div>;
}
