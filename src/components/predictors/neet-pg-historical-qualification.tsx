'use client';

import {useState} from 'react';
import {NEET_PG_2025_POLICIES,NEET_PG_2025_CATEGORIES,parseNeetPg2025Score,compareNeetPg2025Qualification} from '@/lib/neet-pg-historical-qualification';

export function NeetPgHistoricalQualification(){
    const [policy,setPolicy]=useState('');
    const [category,setCategory]=useState('');
    const [score,setScore]=useState('');
    const valid=parseNeetPg2025Score(score)!==null;
    const result=compareNeetPg2025Qualification(score,policy,category);
    return <section aria-labelledby="neet-pg-qualification-title" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
        <h2 id="neet-pg-qualification-title" className="text-xl font-extrabold text-ink">Check a historical NEET PG 2025 score</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">Select the exact 2025-26 policy stage and NBEMS category. The later revised notice applies to third-round counselling for the 2025 examination, not the 2026 examination. No later score or rank is converted.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="min-w-0 text-sm font-bold text-ink">Historical policy stage
                <select value={policy} onChange={event=>setPolicy(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                    <option value="">Choose a 2025 policy stage</option>{NEET_PG_2025_POLICIES.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
            </label>
            <label className="min-w-0 text-sm font-bold text-ink">Exact NBEMS category label
                <select value={category} onChange={event=>setCategory(event.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                    <option value="">Choose a listed category</option>{NEET_PG_2025_CATEGORIES.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
                </select>
            </label>
        </div>
        <label htmlFor="neet-pg-2025-marks" className="mt-4 block text-sm font-bold text-ink">NEET PG 2025 scorecard marks (out of 800)</label>
        <input id="neet-pg-2025-marks" inputMode="text" autoComplete="off" value={score} onChange={event=>setScore(event.target.value.length>64?'Input too long':event.target.value)} aria-invalid={!!score&&!valid} aria-describedby="neet-pg-2025-score-help" className="mt-1 min-h-12 w-full max-w-sm rounded-xl border border-line bg-white px-4 text-lg font-semibold text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
        <p id="neet-pg-2025-score-help" className="mt-2 text-xs text-ink-soft">Whole marks within the theoretical −200 to 800 range for the 2025 marking scheme. Enter the actual historic scorecard marks, not a percentage, percentile or overall rank. Negative marks are supported. Your entry stays in the browser.</p>
        <div role="status" aria-live="polite" aria-atomic="true" className="mt-3">
            {score&&!valid?<p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Enter whole marks between −200 and 800 without extra characters. The entire entry must be valid.</p>:null}
            {score&&valid&&!result?<p className="rounded-xl bg-muted p-3 text-sm text-ink-soft">Choose both the exact historical policy stage and category to compare the score.</p>:null}
            {result?<div className={'rounded-xl p-4 '+(result.meets?'bg-navy-50 text-navy-900':'bg-amber-50 text-amber-900')}>
                <p className="text-xs font-bold uppercase tracking-wide">{result.stage}</p>
                <h3 className="mt-1 text-lg font-extrabold">{result.meets?'Meets the published historical score threshold':'Below the published historical score threshold'}</h3>
                <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <div><dt className="text-xs font-semibold">Entered marks</dt><dd className="text-xl font-extrabold">{result.score}/800</dd></div>
                    <div><dt className="text-xs font-semibold">Published minimum marks</dt><dd className="text-xl font-extrabold">{result.threshold}/800</dd></div>
                    <div className="col-span-2 sm:col-span-1"><dt className="text-xs font-semibold">Published qualifying percentile</dt><dd className="text-xl font-extrabold">{result.percentile}th</dd></div>
                </dl>
                <p className="mt-3 text-sm font-semibold">{result.category} · {result.difference===0?'exactly at the threshold':result.difference>0?`${result.difference} mark${result.difference===1?'':'s'} above the threshold`:`${Math.abs(result.difference)} mark${result.difference===-1?'':'s'} below the threshold`}.</p>
                <p className="mt-2 text-sm leading-relaxed">This compares only the selected published qualification score. It does not establish overall rank, percentile attained, registration or counselling eligibility, seat availability, admission chance, or eligibility for a current examination.</p>
                <a href={result.source} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-2">Read the exact NBEMS notice ↗</a>
            </div>:null}
        </div>
    </section>;
}
