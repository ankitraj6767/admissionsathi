'use client';

import {useId} from 'react';

type Props={
    fullPool:boolean;sourceTotal:number;displayed:number;matches:number;beyond:number;abstained:number;
    historicalLabel:string;matchLabel:string;beyondLabel:string;scopeCaveat:string;
    onlyMatches:boolean;onChange:(onlyMatches:boolean)=>void;
};

/** A summary of literal historical cutoffs; never an outcome probability. */
export function HistoricalThresholdSummary({
    fullPool,sourceTotal,displayed,matches,beyond,abstained,historicalLabel,matchLabel,beyondLabel,scopeCaveat,onlyMatches,onChange,
}:Props){
    const headingId=useId();
    return <section className="mb-4 rounded-2xl border border-line bg-card p-4" aria-labelledby={headingId}>
        <h3 id={headingId} className="text-lg font-extrabold text-ink">{fullPool?'Your historical shortlist':'Historical comparison on this page'}</h3>
        <p role="status" className="mt-2 text-sm text-ink-soft">{fullPool
            ? `All ${sourceTotal} reviewed rows in the exact filtered source pool have been checked against ${historicalLabel}.`
            : sourceTotal!==displayed?`Only ${displayed} displayed rows are checked; the server returned ${sourceTotal} matching source records. This is not a complete shortlist.`
            : 'The displayed rows do not establish a unique, exact source pool. This is not a complete shortlist.'}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[[sourceTotal,'Reviewed pool rows'],[matches,matchLabel],[beyond,beyondLabel],[abstained,'No comparison']].map(([count,label])=>
                <div key={label} className="min-w-0 rounded-xl bg-muted p-3"><dt className="break-words text-xs font-semibold text-ink-soft">{label}</dt><dd className="mt-1 text-xl font-extrabold text-ink">{count}</dd></div>)}
        </dl>
        <p className="mt-3 text-sm text-ink-soft">{scopeCaveat} A cutoff comparison is not current eligibility, admission odds or an offer. Rows outside this reviewed source are not assessed.</p>
        {fullPool&&<div role="group" aria-label="Historical shortlist rows" className="mt-3 flex flex-wrap gap-2">
            <button type="button" aria-pressed={!onlyMatches} onClick={()=>onChange(false)} className={`min-h-11 rounded-xl border border-line px-3 text-sm font-bold ${!onlyMatches?'bg-navy-700 text-white':'bg-white text-navy-700'}`}>All reviewed rows ({sourceTotal})</button>
            <button type="button" aria-pressed={onlyMatches} onClick={()=>onChange(true)} className={`min-h-11 rounded-xl border border-line px-3 text-sm font-bold ${onlyMatches?'bg-navy-700 text-white':'bg-white text-navy-700'}`}>{matchLabel} ({matches})</button>
        </div>}
        {onlyMatches&&matches===0&&<p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No reviewed numeric cutoff meets this historical threshold. This does not establish current admission eligibility. Choose All reviewed rows to inspect source evidence and unavailable values.</p>}
    </section>;
}
