'use client';

import { useState } from 'react';
import {
    JEE_ADVANCED_CRL_COHORTS, JEE_ADVANCED_EVIDENCE_REVIEWED_ON, SCORE_SUPPORT,
    calibratedPlanningRange, evaluateHeldOut, heldOutSupportForScore, historicalRankRange,
} from '@/lib/jee-advanced-rank-evidence';

const fmt = (value: number) => value.toLocaleString('en-IN');
const result = evaluateHeldOut();

export function JeeAdvancedRankEstimator() {
    const [input, setInput] = useState('');
    const score = /^\d{1,3}$/.test(input.trim()) ? Number(input) : NaN;
    const valid = Number.isInteger(score) && score >= 0 && score <= 360;
    const range = valid ? calibratedPlanningRange(score) : null;
    const exactSupport = range ? heldOutSupportForScore(score) : null;
    const historical = valid ? JEE_ADVANCED_CRL_COHORTS.map(cohort => ({
        cohort, range: historicalRankRange(cohort, score),
    })) : [];
    return <section className="rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-6" aria-labelledby="jee-rank-evidence-title">
        <div className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-navy-700">Official score–rank evidence · 2021–2026</div>
        <h2 id="jee-rank-evidence-title" tabIndex={-1} className="mt-3 scroll-mt-3 text-xl font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-navy-600">JEE Advanced Common Rank List (CRL) planning range</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">Enter a JEE Advanced aggregate score out of 360 (not JEE Main percentile). The comparison uses sampled ranks published in IIT Joint Implementation Committee reports. It does not predict your category rank, qualify you for CRL, or guarantee an IIT seat.</p>
        <div className="mt-4 rounded-xl border border-line bg-muted/40 p-3 text-sm text-ink">
            <p className="font-bold">{result.heldOutYear} held-out test: {result.coveredAnchors}/{result.testedAnchors} evaluated anchors covered</p>
            <p className="mt-1 text-ink-soft">{result.testedAnchors} of {result.heldOutTotalAnchors} reported anchors could be evaluated; {result.heldOutExcludedAnchors} were outside model score support. Median interval width: {fmt(result.medianIntervalWidth)} ranks. Coverage is not accuracy or a confidence guarantee; the test evaluates one exam edition.</p>
        </div>
        <label htmlFor="advanced-score" className="mt-5 block font-bold text-ink">Expected aggregate marks (0–360)</label>
        <input id="advanced-score" type="text" value={input} onChange={e => setInput(e.target.value)}
            inputMode="numeric" autoComplete="off" aria-invalid={Boolean(input && !valid)}
            aria-describedby="advanced-score-help"
            className="mt-2 min-h-12 w-full max-w-sm rounded-xl border border-line bg-white px-4 text-lg font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-navy-500" />
        <p id="advanced-score-help" className="mt-1 text-xs text-ink-soft">Whole-number aggregate marks only. The cross-year model supports {SCORE_SUPPORT.min}–{SCORE_SUPPORT.max} marks.</p>
        <div aria-live="polite" aria-atomic="true" className="mt-4">
            {input && !valid && <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Enter a whole number from 0 to 360.</p>}
            {valid && (range ? <div className="rounded-xl bg-blue-50 p-4">
                <p className="text-sm font-bold text-navy-700">Calibrated planning interval · conditional on CRL eligibility</p>
                <p className="mt-1 text-2xl font-extrabold text-navy-900">{fmt(range.lower)}–{fmt(range.upper)}</p>
                <p className="mt-2 text-sm leading-relaxed text-navy-900">This intentionally broad range reflects variation between the official exam editions, not a statistically guaranteed future rank.</p>
                {exactSupport && <div className="mt-3 border-t border-navy-100 pt-3 text-sm text-navy-900">
                    <p className="font-bold">{exactSupport.year} validation at exactly {score} marks</p>
                    <p className="mt-1">{exactSupport.testedAnchors > 0
                        ? `${exactSupport.coveredAnchors}/${exactSupport.testedAnchors} sampled ranks at this exact score fell inside the interval. This is not an accuracy rate or future coverage guarantee.`
                        : 'No sampled ranks at this exact score in the held-out report. The interval is available, but it has not been directly evaluated at these marks.'}</p>
                </div>}
            </div> : <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">No defensible cross-year estimate for this score. It falls outside common observed support.</p>)}
        </div>
        {valid && <div className="mt-5">
            <h3 className="font-bold text-ink">Historical score brackets by edition</h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {historical.map(({cohort, range}) => <li key={cohort.year} className="rounded-xl border border-line p-3">
                    <p className="font-bold text-ink">{cohort.year} CRL</p>
                    <p className="mt-1 text-sm text-ink-soft">{range ? `${fmt(range.lower)}–${fmt(range.upper)} CRL` : 'No finite observed bracket'}</p>
                    <a href={cohort.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official report ↗</a>
                </li>)}
            </ul>
        </div>}
        <details className="mt-5 rounded-xl border border-line p-3">
            <summary className="min-h-11 cursor-pointer py-3 font-bold text-ink focus-visible:outline-2 focus-visible:outline-navy-500">Method, validation and data limitations</summary>
            <p className="text-sm leading-relaxed text-ink-soft">Training reference: {result.trainYears.join(', ')}. Calibration: {result.calibrationYears.join(', ')} ({fmt(result.calibrationAnchors)} of {fmt(result.calibrationTotalAnchors)} sampled anchors evaluated; {fmt(result.calibrationExcludedAnchors)} outside support). Independent evaluation: {result.heldOutYear} ({result.coveredAnchors}/{result.testedAnchors} evaluated anchors inside the interval across {result.testedDistinctScores} distinct marks; {result.heldOutExcludedAnchors} of {result.heldOutTotalAnchors} reported anchors outside support; median width {fmt(result.medianIntervalWidth)} ranks). The uncalibrated envelope covered {result.baselineCoveredAnchors}/{result.testedAnchors}. This is one held-out exam edition, with correlated samples, not a confidence level or promise for future years. Rank ties, subject-level eligibility, exam difficulty and tie-breaking rules can materially change outcomes.</p>
            <p className="mt-3 text-xs text-ink-soft">Sources reviewed {JEE_ADVANCED_EVIDENCE_REVIEWED_ON} IST. All six reports use 360 aggregate marks. No raw applicant information is retained.</p>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {JEE_ADVANCED_CRL_COHORTS.map(c=><li key={c.year}><a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">{c.year} report ↗</a></li>)}
            </ul>
        </details>
    </section>;
}
