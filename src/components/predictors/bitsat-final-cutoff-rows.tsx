'use client';

import {useState} from 'react';
import {
    BITSAT_CYCLES,BITSAT_CAMPUSES,bitsatScoreDraft,bitsatHistoricalThreshold,
    type BitsatCycle,type BitsatPair,
} from '@/lib/bitsat-final-cutoff-comparison';

type Props={pairs:BitsatPair[];sourceUrl:string};
const selectStyle='mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:ring-2 focus-visible:ring-navy-500';
export function BitsatFinalCutoffRows({pairs,sourceUrl}:Props){
    const [cycle,setCycle]=useState<BitsatCycle>('2026-2027');
    const [campus,setCampus]=useState('');
    const [programme,setProgramme]=useState('');
    const [score,setScore]=useState('');
    const [confirmed,setConfirmed]=useState(false);
    const [onlyMatches,setOnlyMatches]=useState(false);
    const programmes=[...new Set(pairs.map(pair=>pair.programme))].sort((a,b)=>a.localeCompare(b,'en-IN'));
    const visible=pairs.filter(pair=>(!campus||pair.campus===campus)&&(!programme||pair.programme===programme));
    const validScore=bitsatScoreDraft(score.trim())!==null;
    const compare=validScore&&confirmed;
    const rows=visible.map(pair=>({
        pair,
        status:compare?bitsatHistoricalThreshold(score.trim(),cycle==='2025-2026'?pair.prior:pair.current,cycle):null,
    }));
    const above=rows.filter(row=>row.status==='above').length;
    const equal=rows.filter(row=>row.status==='at-cutoff').length;
    const below=rows.filter(row=>row.status==='below').length;
    const abstained=compare?rows.length-above-equal-below:0;
    const matchingOnly=compare&&onlyMatches;
    const shown=matchingOnly?rows.filter(row=>row.status==='above'||row.status==='at-cutoff'):rows;
    const resetComparison=()=>{setConfirmed(false);setOnlyMatches(false);};
    return <div className="space-y-4">
        <section className="rounded-2xl border border-line bg-blue-50 p-4 sm:p-6" aria-labelledby="bitsat-compare-title">
            <h2 id="bitsat-compare-title" className="text-xl font-extrabold text-ink">Compare your official score with a historical final cutoff</h2>
            <p className="mt-2 text-sm text-ink-soft">Choose the exact BITSAT scorecard cycle and a score in the archive’s 390-mark scope. This is a numerical threshold comparison only. Programme eligibility, subject combination, preferences, qualifying marks and the issuer’s tie-break rules are not checked.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label htmlFor="bitsat-cycle" className="min-w-0 text-sm font-bold text-ink">Scorecard academic cycle
                    <select id="bitsat-cycle" value={cycle} onChange={e=>{setCycle(e.target.value==='2025-2026'?'2025-2026':'2026-2027');setScore('');resetComparison();}} className={selectStyle}>
                        {BITSAT_CYCLES.map(value=><option value={value} key={value}>{value}</option>)}
                    </select>
                </label>
                <label htmlFor="bitsat-campus" className="min-w-0 text-sm font-bold text-ink">Exact campus
                    <select id="bitsat-campus" value={campus} onChange={e=>{setCampus(e.target.value);resetComparison();}} className={selectStyle}>
                        <option value="">All reviewed campuses</option>{BITSAT_CAMPUSES.map(value=><option key={value} value={value}>{value}</option>)}
                    </select>
                </label>
                <label htmlFor="bitsat-programme" className="min-w-0 text-sm font-bold text-ink">Exact programme
                    <select id="bitsat-programme" value={programme} onChange={e=>{setProgramme(e.target.value);resetComparison();}} className={selectStyle}>
                        <option value="">All reviewed programmes</option>{programmes.map(value=><option key={value} value={value}>{value}</option>)}
                    </select>
                </label>
                <label htmlFor="bitsat-score" className="min-w-0 text-sm font-bold text-ink">Official score (optional)
                    <input id="bitsat-score" value={score} onChange={e=>{setScore(e.target.value.length<=64?e.target.value:'[Input too long]');resetComparison();}}
                        inputMode="numeric" autoComplete="off" aria-invalid={score!==''&&!validScore} aria-describedby="bitsat-score-help" placeholder="0–390" className={selectStyle}/>
                </label>
            </div>
            <p id="bitsat-score-help" className="mt-2 text-xs text-ink-soft">Only whole numbers from 0 to 390 are supported by this reviewed source scope. Other score scales, ranks or percentiles are not converted. Your score stays in browser memory; there is no submission.</p>
            {score!==''&&!validScore&&<p role="status" className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Enter a whole score within the archive’s 390-mark scale. Other values are not compared.</p>}
            <label className="mt-3 flex min-h-11 items-center gap-3 text-sm font-semibold text-ink">
                <input type="checkbox" checked={confirmed} disabled={!validScore} onChange={e=>{setConfirmed(e.target.checked);setOnlyMatches(false);}} className="h-5 w-5 shrink-0 focus-visible:ring-2 focus-visible:ring-navy-500"/>
                I confirm the exact scorecard cycle and source scale. I understand that this checks cutoff scores only, not eligibility or admission.
            </label>
            <button type="button" onClick={()=>{setScore('');resetComparison();}} className="mt-2 min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700">Clear personal score</button>
        </section>
        {compare&&<section className="rounded-2xl border border-line bg-card p-4" aria-labelledby="bitsat-shortlist">
            <h2 id="bitsat-shortlist" className="text-lg font-extrabold text-ink">Historical numerical shortlist</h2>
            <p role="status" className="mt-2 text-sm text-ink-soft">Checked {rows.length} exact reviewed programme/campus records against the published final {cycle} cutoffs. A score at the cutoff is not automatically an eligible or allotted seat.</p>
            <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[[above,'Above cutoff'],[equal,'At cutoff (tie rule)'],[below,'Below cutoff'],[abstained,'No comparison']].map(([number,label])=>(
                    <div key={label} className="rounded-xl bg-muted p-3"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 text-xl font-extrabold text-ink">{number}</dd></div>
                ))}
            </dl>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Historical shortlist rows">
                <button type="button" aria-pressed={!matchingOnly} onClick={()=>setOnlyMatches(false)} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700">All reviewed ({rows.length})</button>
                <button type="button" aria-pressed={matchingOnly} onClick={()=>setOnlyMatches(true)} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700">Above or at ({above+equal})</button>
            </div>
        </section>}
        <p role="status" className="text-sm text-ink-soft">{shown.length} displayed exact campus/programme records. Scores from the two years are separately published observations; their numerical difference is not an expected future cutoff.</p>
        {shown.length===0&&<p className="rounded-xl bg-muted p-3 text-sm text-ink-soft">No reviewed record meets these exact selections. This does not establish programme availability, eligibility or your admission chances.</p>}
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="BITSAT final score observations">
            {shown.map(({pair,status})=><li key={JSON.stringify([pair.campus,pair.programme])} className="min-w-0 rounded-xl border border-line bg-white p-4">
                <p className="text-xs font-bold text-navy-700">{pair.campus}</p>
                <h3 className="mt-1 break-words text-sm font-extrabold text-ink">{pair.programme}</h3>
                <dl className="mt-3 grid grid-cols-2 gap-2">
                    {([[2025,pair.prior],[2026,pair.current]] as const).map(([year,observation])=><div key={year} className="min-w-0 rounded-lg bg-muted p-2">
                        <dt className="text-xs font-semibold text-ink-soft">{year}–{year===2025?'26':'27'}</dt>
                        <dd className="mt-1 text-sm font-extrabold text-ink">{observation?observation.score+' / 390':'Not listed'}</dd>
                        {observation&&<dd><a href={sourceUrl.split('?')[0]+'?yr='+observation.cycle+'#'+observation.cycle} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Issuer table {observation.table}, row {observation.row} ↗</a></dd>}
                    </div>)}
                </dl>
                {pair.prior&&pair.current&&<p className="mt-2 text-xs text-ink-soft">Observed change: {pair.current.score-pair.prior.score>0?'+':''}{pair.current.score-pair.prior.score} score points (not a forecast)</p>}
                {status==='above'&&<p className="mt-2 rounded-lg bg-green-50 px-2 py-1 text-xs font-semibold text-green-800">Above selected year’s final cutoff</p>}
                {status==='at-cutoff'&&<p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900">At selected year’s final cutoff; issuer tie-break applies</p>}
                {status==='below'&&<p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs font-semibold text-amber-900">Below selected year’s final cutoff</p>}
                {status==='not-comparable'&&<p className="mt-2 text-xs text-ink-soft">No reviewed numerical cutoff for this selected cycle; no comparison.</p>}
            </li>)}
        </ul>
    </div>;
}
