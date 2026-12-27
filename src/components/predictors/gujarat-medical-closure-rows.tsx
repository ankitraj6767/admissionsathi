'use client';
import {useState} from 'react';
import {exactEvidenceNumericDraft} from '@/lib/exact-evidence-numeric-draft';
import {GUJARAT_MEDICAL_SOURCE,gujaratMedicalComparison,parseGujaratMedicalRank,type GujaratMedicalRow,type GujaratMedicalScope} from '@/lib/gujarat-medical-closure-filters';

export function GujaratMedicalClosureRows({rows,scope,total,page,pageCount}:{rows:GujaratMedicalRow[];scope:GujaratMedicalScope;total:number;page:number;pageCount:number}){
 const [confirmed,setConfirmed]=useState(false);
 const [draft,setDraft]=useState('');
 const rank=confirmed?parseGujaratMedicalRank(draft):null;
 const invalid=confirmed&&draft!==''&&rank===null;
 const earlier=rank===null?0:rows.filter(r=>rank<=r.rank).length;
 return <div className="space-y-4">
  <div className="rounded-xl border border-line bg-muted/40 p-4">
   <h3 className="font-extrabold text-ink">Optional private numerical comparison</h3>
   <p className="mt-2 text-sm text-ink-soft">Compare only the NEET Rank printed on the 2026 UG result, not Gujarat general merit, category merit or a score/percentile. Choose your exact issuer course, quota and category first. The rank is calculated only in this page, not included in the filter URL or saved.</p>
   <label className="mt-3 flex min-h-11 items-start gap-3 text-sm font-semibold text-ink"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-navy-700" checked={confirmed} onChange={e=>{setConfirmed(e.target.checked);setDraft('');}}/>I confirm my NEET UG 2026 rank type and the selected {scope.course} · {scope.quota} · {scope.category} historical scope.</label>
   <label className="block text-sm font-bold text-ink">NEET UG 2026 rank
    <input aria-invalid={invalid} aria-describedby={invalid?'gujarat-rank-error':undefined} disabled={!confirmed} type="text" inputMode="numeric" autoComplete="off" value={draft} onChange={e=>setDraft(exactEvidenceNumericDraft(e.target.value))} className="mt-1 block min-h-11 w-full max-w-xs rounded-xl border border-line bg-card px-3 disabled:opacity-50" />
   </label>
   {invalid&&<p id="gujarat-rank-error" role="alert" className="mt-2 text-sm font-semibold text-red-700">Enter one complete positive whole rank (up to 3,000,000), without separators or decimals.</p>}
   {rank!==null&&<p role="status" className="mt-3 text-sm font-semibold text-ink">{earlier} of {rows.length} {pageCount===1?'included exact-scope records':'records on this page'} have a reported last rank numerically equal to or later than your entered rank. {pageCount>1&&<>Page {page} of {pageCount}; {total} included records in this exact scope. Other pages are not compared here.</>} This arithmetic is not an admission, eligibility or vacancy estimate.</p>}
  </div>
  <ul aria-label="Published Gujarat historical closure records" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rows.map(r=><li key={r.id} className="min-w-0 rounded-xl border border-line bg-card p-4 shadow-card"><h3 className="break-words font-extrabold text-ink">{r.collegeName}</h3><p className="mt-1 text-xs font-semibold text-ink-soft">{r.code} · {r.course} · {r.quota} · {r.category}</p><dl className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-muted p-3"><div><dt className="text-xs text-ink-soft">NEET rank</dt><dd className="font-extrabold tabular-nums">{r.rank.toLocaleString('en-IN')}</dd></div><div><dt className="text-xs text-ink-soft">NEET score</dt><dd className="font-extrabold tabular-nums">{r.score}</dd></div><div><dt className="text-xs text-ink-soft">Percentile</dt><dd className="break-words font-extrabold tabular-nums">{r.percentile}</dd></div></dl>{rank!==null&&<p className="mt-3 text-sm font-semibold text-ink">{gujaratMedicalComparison(rank,r.rank)}</p>}<a href={GUJARAT_MEDICAL_SOURCE+'#page='+r.page} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline underline-offset-4">Official PDF · p. {r.page}, data row {r.row}<span className="sr-only"> — {r.code} {r.quota} {r.category}</span></a></li>)}</ul>
 </div>;
}
