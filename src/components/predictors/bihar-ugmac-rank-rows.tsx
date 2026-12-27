'use client';
import {useState} from 'react';
import {exactEvidenceNumericDraft} from '@/lib/exact-evidence-numeric-draft';
import {BIHAR_UGMAC_SOURCE,BIHAR_UGMAC_RELATIONS,biharUgmacRelation,parseBiharUgmacAir,type BiharUgmacRow,type BiharUgmacFilter} from '@/lib/bihar-ugmac-rank-filters';
export function BiharUgmacRankRows({rows,filter}:{rows:BiharUgmacRow[];filter:BiharUgmacFilter}){
 const [confirmed,setConfirmed]=useState(false),[draft,setDraft]=useState('');
 const rank=confirmed?parseBiharUgmacAir(draft):null;
 const invalid=confirmed&&draft!==''&&rank===null;
 const counts={earlier:0,within:0,later:0};
 if(rank!==null)for(const r of rows)counts[biharUgmacRelation(rank,r)]++;
 return <div className="space-y-4">
  <div className="rounded-xl border border-line bg-muted/40 p-4"><h3 className="font-extrabold text-ink">Optional local historical AIR comparison</h3><p className="mt-2 text-sm text-ink-soft">Enter your NEET UG 2026 All India Rank (AIR) only, not Bihar UR rank, category rank or score. The input is calculated locally, not saved or added to the filter URL. This historical calculation cannot establish admission or eligibility.</p>
   <label className="mt-3 flex min-h-11 items-start gap-3 text-sm font-semibold text-ink"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-navy-700" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setDraft('');}}/>I confirm the NEET UG 2026 AIR and the same UGMAC Round 1 scope: {filter.course} · {filter.seatType} · {filter.category}.</label>
   <label className="block text-sm font-bold text-ink">NEET UG 2026 AIR<input type="text" inputMode="numeric" autoComplete="off" disabled={!confirmed} aria-invalid={invalid} aria-describedby={invalid?'bihar-ugmac-air-error':undefined} value={draft} onChange={e=>setDraft(exactEvidenceNumericDraft(e.target.value))} className="mt-1 block min-h-11 w-full max-w-xs rounded-xl border border-line bg-card px-3 disabled:opacity-50"/></label>
   {invalid&&<p id="bihar-ugmac-air-error" role="alert" className="mt-2 text-sm font-semibold text-red-700">Enter one complete positive whole AIR (up to 3,000,000), without separators or decimals.</p>}
   {rank!==null&&<div role="status" className="mt-3 rounded-xl bg-card p-3 text-sm font-semibold text-ink"><p>All {rows.length} included records in this exact scope compared numerically:</p><p className="mt-1">{counts.earlier} earlier · {counts.within} within the printed range · {counts.later} later.</p><p className="mt-1 text-xs font-normal text-ink-soft">These are arithmetic comparisons, not admission probabilities, recommendations or eligibility.</p></div>}
  </div>
  <ul aria-label="Published Bihar UGMAC Round 1 historical AIR records" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map(r=><li key={r.id} className="min-w-0 rounded-xl border border-line bg-card p-4 shadow-card"><h3 className="break-words font-extrabold text-ink">{r.institute}</h3><p className="mt-1 text-xs font-semibold text-ink-soft">{r.course} · {r.seatType} · {r.category}</p><dl className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-muted p-3"><div><dt className="text-xs text-ink-soft">Opening NEET-AIR</dt><dd className="font-extrabold tabular-nums">{r.openingAir.toLocaleString('en-IN')}</dd></div><div><dt className="text-xs text-ink-soft">Closing NEET-AIR</dt><dd className="font-extrabold tabular-nums">{r.closingAir.toLocaleString('en-IN')}</dd></div></dl>{rank!==null&&<p className="mt-3 text-sm font-semibold text-ink">{BIHAR_UGMAC_RELATIONS[biharUgmacRelation(rank,r)]}</p>}<a href={BIHAR_UGMAC_SOURCE+'#page='+r.page} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline underline-offset-4">Official PDF · p. {r.page}, row {r.row}<span className="sr-only"> · {r.institute} {r.seatType} {r.category}</span></a></li>)}</ul>
 </div>;
}
