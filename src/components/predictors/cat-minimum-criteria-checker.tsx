'use client';

import {useState} from 'react';
import type {CatPolicy} from '@/lib/cat-minimum-criteria';
import {CAT_PERCENTILE_FIELDS,compareCatPercentiles,percentileHundredths,type CatPercentiles,type CatField} from '@/lib/cat-percentile-comparison';

const labels:Record<CatField,string>={overall:'Overall percentile',varc:'VARC percentile',dilr:'DILR percentile',qa:'QA percentile'};
const inputStyle='mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm font-semibold text-ink focus-visible:ring-2 focus-visible:ring-navy-500';
const blank:CatPercentiles={overall:'',varc:'',dilr:'',qa:''};
export function CatMinimumCriteriaChecker({policies}:{policies:CatPolicy[]}){
    const [scores,setScores]=useState<CatPercentiles>(blank);
    const [selection,setSelection]=useState<Record<string,string>>({});
    const [query,setQuery]=useState('');
    const anyInput=CAT_PERCENTILE_FIELDS.some(field=>scores[field]!=='');
    const valid=CAT_PERCENTILE_FIELDS.every(field=>percentileHundredths(scores[field].trim())!==null);
    const shown=policies.filter(p=>(p.institution+' '+p.programme).toLowerCase().includes(query.trim().toLowerCase()));
    return <section aria-labelledby="cat-numeric-title" className="space-y-4">
        <div className="rounded-2xl border border-line bg-white p-4 sm:p-6">
            <h2 id="cat-numeric-title" className="text-xl font-extrabold text-ink">Check your CAT 2026 numerical thresholds</h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">Use the actual overall and sectional percentiles from your CAT 2026 scorecard. For a policy publishing an overall-only threshold, only the overall value is compared. Choose the exact official category row separately for each programme; category or academic-group eligibility is not inferred. The checker only applies the listed numerical limits, not additional academic, degree, raw/scaled-score, work-experience or shortlist criteria.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {CAT_PERCENTILE_FIELDS.map(field=><label key={field} htmlFor={'cat-percentile-'+field} className="text-sm font-bold text-ink">{labels[field]}
                    <input id={'cat-percentile-'+field} value={scores[field]} inputMode="decimal" autoComplete="off" maxLength={6}
                        onChange={e=>setScores(previous=>({...previous,[field]:e.target.value.slice(0,6)}))} placeholder="0–100" className={inputStyle}/>
                </label>)}
            </div>
            {anyInput&&!valid&&<p role="status" className="mt-3 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">Enter valid percentiles from 0 to 100 with up to two decimal places. Usually all four are needed; overall-only policies require only overall. A blank is not zero.</p>}
            <p className="mt-3 text-xs text-ink-soft">Scores and selected categories stay in browser memory. Nothing is submitted and no marks-to-rank estimate is calculated.</p>
            <button type="button" onClick={()=>{setScores(blank);setSelection({});}} className="mt-3 min-h-11 rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Clear personal inputs</button>
        </div>
        <div className="rounded-xl border border-line bg-card p-3">
            <label htmlFor="cat-policy-search" className="text-sm font-bold text-ink">Filter reviewed IIM programmes</label>
            <input id="cat-policy-search" type="search" value={query} onChange={e=>setQuery(e.target.value.slice(0,80))} placeholder="e.g. Ahmedabad, MBA, HRM" className={inputStyle}/>
        </div>
        {shown.length===0?<p role="status" className="rounded-xl bg-muted p-3 text-sm text-ink-soft">No reviewed programme matches your search. Consult the official MBA admission policy directory for other institutions.</p>:
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {shown.map(p=>{
                    const selected=selection[p.id]??'';
                    const index=selected!==''?Number(selected):-1;
                    const row=index>=0?p.rows[index]:undefined;
                    const result=row&&anyInput?compareCatPercentiles(scores,row,p.minimumWording):null;
                    const overallOnly=row?.varc===null&&row?.dilr===null&&row?.qa===null;
                    return <li key={p.id} className="flex min-w-0 flex-col rounded-2xl border border-line bg-card p-4">
                        <p className="text-xs font-bold text-navy-700">2027–29 · CAT 2026 · official policy</p>
                        <h3 className="mt-1 text-lg font-extrabold text-ink">{p.institution}</h3>
                        <p className="text-sm font-semibold text-ink">{p.programme}</p>
                        <p className="mt-1 text-xs text-ink-soft">{p.stage}</p>
                        <label htmlFor={'cat-category-'+p.id} className="mt-3 text-sm font-bold text-ink">Exact printed category / column
                            <select id={'cat-category-'+p.id} value={selected} onChange={e=>setSelection(prev=>({...prev,[p.id]:e.target.value}))} className={inputStyle}>
                                <option value="">Choose the applicable source row</option>
                                {p.rows.map((r,i)=><option key={r.categoryLabel+'|'+(r.sourceColumn??'')} value={i}>{r.categoryLabel}{r.sourceColumn?' · '+r.sourceColumn:''}</option>)}
                            </select>
                        </label>
                        {row?<div className="mt-3 rounded-xl bg-muted p-3">
                            <dl className="grid grid-cols-2 gap-2">
                                {CAT_PERCENTILE_FIELDS.map(field=><div key={field}><dt className="text-xs text-ink-soft">{labels[field]}</dt><dd className="text-sm font-extrabold text-ink">{row[field]??'Not listed'}</dd></div>)}
                            </dl>
                            {row.class10Minimum!==undefined&&row.class12Minimum!==undefined&&<p className="mt-2 text-xs text-ink-soft">Also listed: Class X {row.class10Minimum}% and XII {row.class12Minimum}% minimums (not checked here; consult exceptions).</p>}
                        </div>:<p className="mt-3 text-xs text-ink-soft">Select a source row to see its published thresholds.</p>}
                        <div aria-live="polite">
                            {result?.status==='numerical-minimums-reached'&&<p className="mt-3 rounded-lg bg-green-50 p-2 text-sm font-bold text-green-800">{overallOnly?'Listed overall numerical minimum reached; sectional thresholds are not listed in this table.':'All four listed numerical minimums reached.'} This is not an eligibility, shortlist or admission result.</p>}
                            {result?.status==='invalid-input'&&<p className="mt-3 text-xs text-ink-soft">Enter {overallOnly?'the overall percentile':'all four percentiles'} to check this row.</p>}
                            {result?.status==='below-listed-minimum'&&<p className="mt-3 rounded-lg bg-amber-50 p-2 text-sm font-bold text-amber-900">Below listed minimum: {result.below.map(field=>labels[field]).join(', ')}.</p>}
                            {result?.status==='at-source-boundary'&&<p className="mt-3 rounded-lg bg-amber-50 p-2 text-sm font-bold text-amber-900">At a listed boundary ({result.equal.map(field=>labels[field]).join(', ')}). The source says “above”; verify the exact rule with the issuer.</p>}
                        </div>
                        <p className="my-3 text-sm leading-relaxed text-ink-soft"><strong>Other required conditions:</strong> {p.additionalCriteria}</p>
                        <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Read official policy and criteria ↗</a>
                    </li>;
                })}
            </ul>}
    </section>;
}
