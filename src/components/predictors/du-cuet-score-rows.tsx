'use client';

import {useState} from 'react';
import type { DuPublicRow, DuCategory } from '@/lib/du-cuet-historical-scores';
import { compareHistoricalScore, decimalScore } from '@/lib/historical-score-comparison';

export function DuCuetScoreRows({rows,category,programme,sourceUrl}:{rows:DuPublicRow[];category:DuCategory;programme:string;sourceUrl:string}) {
    const [score,setScore] = useState('');
    const compare = Boolean(programme) && decimalScore(score.trim())!==null;
    return <div>
        {programme ? <div className="mb-4 rounded-xl border border-line bg-blue-50 p-4">
            <label htmlFor="du-comparable-score" className="block font-bold text-ink">Your exact programme-specific CUET score (optional)</label>
            <input id="du-comparable-score" value={score} onChange={e=>setScore(e.target.value.slice(0,10))} inputMode="decimal" autoComplete="off"
                aria-describedby="du-score-help" className="mt-2 min-h-11 w-full max-w-sm rounded-xl border border-line bg-white px-3 text-ink focus-visible:ring-2 focus-visible:ring-navy-500" />
            <p id="du-score-help" className="mt-2 text-sm text-ink-soft">Compare only the same programme, subjects, category and scoring basis as this 2026–27 source. Your score stays in this browser; comparisons cover the displayed page only.</p>
            {score && !compare && <p role="status" className="mt-2 text-xs text-amber-800">Enter a number with up to four decimal places.</p>}
        </div> : <p className="mb-4 rounded-xl bg-blue-50 p-3 text-sm text-navy-900">Select an exact programme to compare your compatible CUET score locally. Different programmes may use different subject combinations and scoring scales.</p>}
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label="Historical minimum allocation scores">
            {rows.map(row=>{
                const status=compare?compareHistoricalScore(score.trim(),row.score):null;
                return <li key={row.serial} className="flex min-w-0 flex-col rounded-xl border border-line bg-card p-3">
                    <p className="break-words text-sm font-extrabold text-ink">{row.college}</p>
                    <p className="mt-1 break-words text-xs leading-relaxed text-ink-soft">{row.programme}</p>
                    <p className="mt-3 text-xs font-bold text-ink-soft">{category} · Round I minimum score</p>
                    <p className="mt-1 text-lg font-extrabold text-ink">{row.score===null?'Not listed':row.score}</p>
                    {status==='at-or-above' && <p className="mt-2 rounded-lg bg-green-50 px-2 py-1 text-xs font-bold text-green-800">At or above the historical score</p>}
                    {status==='below' && <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1 text-xs font-bold text-amber-900">Below the historical score</p>}
                    {status==='not-listed' && <p className="mt-2 text-xs text-ink-soft">No comparison: source cell is blank.</p>}
                    <a href={sourceUrl+'#page='+row.sourcePage} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official PDF · row {row.serial}, p. {row.sourcePage}{row.sourceEndPage!==row.sourcePage?'–'+row.sourceEndPage:''} ↗</a>
                </li>;
            })}
        </ul>
    </div>;
}
