'use client';
import { useState } from 'react';
import { historicalNeetAirEnvelope, historicalNeetAirBand, parseNeetUgMarks, NEET_UG_SCORE_EVIDENCE } from '@/lib/neet-ug-score-evidence';
const fmt = (n:number) => n.toLocaleString('en-IN');
export function NeetUgScoreEnvelope() {
    const [input,setInput] = useState('');
    const score = parseNeetUgMarks(input);
    const valid = score !== null;
    const result = score !== null ? historicalNeetAirEnvelope(score) : null;
    const band = score !== null ? historicalNeetAirBand(score) : null;
    return <section className="rounded-2xl border border-line bg-card p-4 shadow-sm sm:p-6" aria-labelledby="neet-score-title">
        <h2 id="neet-score-title" className="text-xl font-extrabold text-ink">Compare a score with NEET UG 2026</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">Official NTA aggregate counts bound the historical All India Rank (AIR) of a ranked candidate. Ties can occupy multiple ranks. This is not a 2027 estimate or a category rank.</p>
        <label htmlFor="neet-historical-score" className="mt-5 block font-bold text-ink">Marks out of 720</label>
        <input id="neet-historical-score" inputMode="numeric" autoComplete="off" value={input} onChange={e=>setInput(e.target.value.length > 64 ? 'Input too long' : e.target.value)} aria-invalid={!!input && !valid} aria-describedby="neet-score-help" className="mt-2 min-h-12 w-full max-w-sm rounded-xl border border-line bg-white px-4 text-lg font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-navy-500" />
        <p id="neet-score-help" className="mt-1 text-xs text-ink-soft">Whole-number marks only. Official aggregate anchors cover 500–715 (2026 maximum).</p>
        <div role="status" aria-live="polite" aria-atomic="true" className="mt-4">
            {input && !valid && <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Enter whole-number marks from 0 to 720.</p>}
            {valid && (result && band ? <div className="rounded-xl bg-blue-50 p-4 text-navy-900">
                <p className="text-sm font-bold">Historical AIR bounds · 2026 only · if ranked</p>
                <p className="mt-1 text-2xl font-extrabold">{fmt(result.lower)}–{fmt(result.upper)}</p>
                <p className="mt-2 text-sm">{result.strictlyHigherThreshold !== null ? `${fmt(result.lower-1)} candidates scored at least ${result.strictlyHigherThreshold}, strictly higher than this mark.` : 'No higher published aggregate threshold is available.'} The official count at or above {result.atLeastThreshold} is {fmt(result.upper)}. These bounds do not resolve ties or interpolate between published counts.</p>
                <p className="mt-2 text-sm font-semibold">Every whole mark from {band.minScore} to {band.maxScore} has these same published bounds. NTA has not published counts in this release that distinguish marks within that band.</p>
                <p className="mt-2 text-xs"><a href={NEET_UG_SCORE_EVIDENCE.source + '#page=2'} target="_blank" rel="noopener noreferrer" className="font-bold underline">NTA score counts · 16 July 2026 · page 2 ↗</a> · Not an estimated rank or admission probability.</p>
            </div> : <p className="rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">No supported historical rank envelope for this mark. {score !== null && score > NEET_UG_SCORE_EVIDENCE.maxScore ? 'It exceeds the 2026 maximum score.' : 'The aggregate release does not cover marks below 500.'}</p>)}
        </div>
    </section>;
}
