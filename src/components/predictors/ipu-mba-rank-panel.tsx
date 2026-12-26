'use client';
import {useState} from 'react';
import type {IpuMbaCell} from '@/lib/ipu-mba-historical-ranks';
import {compareIpuMbaRank} from '@/lib/ipu-mba-rank-comparison';
export function IpuMbaRankPanel({rows,category,exam,sourceUrl}:{rows:IpuMbaCell[];category:string;exam:string;sourceUrl:string}){
    const [confirmed,setConfirmed]=useState(false),[rank,setRank]=useState('');
    return <div className="space-y-4">
        {category&&<section className="rounded-2xl border border-line bg-white p-4" aria-label="Optional exact source rank comparison">
            <h3 className="font-extrabold text-ink">Compare the same source rank only</h3>
            <p className="mt-2 text-sm text-ink-soft">Verify the actual GGSIPU MBA {exam} 2026 counselling rank list and exact category {category}. The table gives rank, not CAT or CMAT percentile, score, or a guaranteed national rank basis.</p>
            <label className="mt-3 flex min-h-11 items-start gap-2 text-sm font-bold text-ink"><input type="checkbox" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setRank('');}} className="mt-1 h-5 w-5"/>I have verified the matching 2026 source rank list and printed category.</label>
            <div className="mt-2 flex flex-wrap items-end gap-3">
                <label className="text-sm font-bold text-ink">Matching source rank (optional)<input inputMode="numeric" autoComplete="off" maxLength={7} disabled={!confirmed} value={rank} onChange={e=>setRank(e.target.value.slice(0,7))} className="mt-1 block min-h-11 w-full rounded-xl border border-line px-3 disabled:opacity-60"/></label>
                <button type="button" onClick={()=>{setRank('');setConfirmed(false);}} className="min-h-11 rounded-xl border border-line px-4 font-bold text-navy-700">Clear rank</button>
            </div>
            {rank&&!/^[1-9]\d{0,6}$/.test(rank)&&<p role="status" className="mt-2 text-sm text-amber-900">Enter a positive whole rank, not marks or percentile.</p>}
            <p className="mt-2 text-xs text-ink-soft">Compares visible unannotated rows only. No rank is submitted, stored or included in your URL. Changing filters or pages clears the input.</p>
        </section>}
        <ul className="grid gap-3 md:grid-cols-2">
            {rows.map(r=>{const match=category?compareIpuMbaRank(rank,r.maxRank,r.comparable,confirmed):null;return <li key={r.id} className="min-w-0 rounded-2xl border border-line bg-card p-4 shadow-card">
                <p className="text-xs font-bold text-navy-700">{exam} · Source serial {r.serial} · {r.category} · PDF page {r.page}</p>
                <h3 className="mt-1 break-words text-base font-extrabold text-ink">{r.institute}</h3><p className="mt-1 text-sm text-ink-soft">{r.course}</p>
                <dl className="mt-3 grid grid-cols-2 gap-3 rounded-xl bg-muted p-3">
                    <div><dt className="text-xs font-semibold text-ink-soft">Printed Min Rank</dt><dd className="font-extrabold text-ink">{r.minRank.toLocaleString('en-IN')}</dd>{r.minAnnotation&&<dd className="text-xs text-ink-soft">{r.minAnnotation}</dd>}</div>
                    <div><dt className="text-xs font-semibold text-ink-soft">Printed Max Rank</dt><dd className="font-extrabold text-ink">{r.maxRank.toLocaleString('en-IN')}</dd>{r.maxAnnotation&&<dd className="text-xs text-ink-soft">{r.maxAnnotation}</dd>}</div>
                </dl>
                {!r.comparable&&<p className="mt-2 rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-900">Issuer priority annotation retained. No ordinary rank comparison for this cell.</p>}
                <div aria-live="polite">{match&&<p className="mt-2 rounded-lg bg-muted p-2 text-xs font-semibold text-ink">{match==='at-or-ahead'?'At or ahead of':'Behind'} the printed historical Max Rank. Not an admission outcome.</p>}</div>
                <details className="mt-2 rounded-xl border border-line p-2"><summary className="min-h-11 cursor-pointer py-2 text-xs font-bold text-navy-800">Literal source cell</summary><p className="text-sm text-ink-soft">{r.printed}</p></details>
                <a href={sourceUrl+'#page='+r.page} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-navy-700 underline">Verify PDF page {r.page}<span className="sr-only"> (opens in new tab)</span></a>
            </li>})}
        </ul>
    </div>;
}
