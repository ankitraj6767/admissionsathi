'use client';
import {useState} from 'react';
import {compareMhMba,parseMhMbaMerit,parseMhMbaScore,MH_MBA_POOL_LABELS,MH_MBA_SOURCE,type MhMbaPool,type MhMbaRow} from '@/lib/maharashtra-mba-cap-scope';
const control='min-h-12 min-w-0 rounded-xl border border-line bg-card px-3 focus-visible:ring-2 focus-visible:ring-navy-500';
export function MhMbaCapComparator({pool,rows}:{pool:MhMbaPool;rows:MhMbaRow[]}){
 const [metric,setMetric]=useState<'merit'|'score'|''>(''),[value,setValue]=useState(''),[confirmed,setConfirmed]=useState(false);
 const valid=metric==='merit'?parseMhMbaMerit(value)!==null:metric==='score'?parseMhMbaScore(value)!==null:false;
 return <section aria-labelledby="mh-mba-evidence" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
 <h2 id="mh-mba-evidence" className="text-xl font-extrabold text-ink">{pool} · {MH_MBA_POOL_LABELS[pool]}</h2><p className="mt-2 text-sm text-ink-soft">Compare a single optional value from this exact historical Maharashtra CAP 2026–27 merit scope against the published Stage-I cutoff. State General Merit No. and Merit Score are different fields, not conversions. The entered value remains local, and the comparison never establishes eligibility, admission or a future cutoff.</p>
 <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm font-bold">Exact historical metric<select className={control} value={metric} onChange={e=>{setMetric(e.target.value==='merit'?'merit':e.target.value==='score'?'score':'');setValue('');setConfirmed(false);}}><option value="">View source rows without comparison</option><option value="merit">State General Merit No.</option><option value="score">Merit Score as printed</option></select></label>
 <label className="grid gap-1 text-sm font-bold">Optional historical value<input className={control} disabled={!metric} autoComplete="off" type="text" inputMode={metric==='score'?'decimal':'numeric'} value={value} aria-invalid={value!==''&&!valid} onChange={e=>{setValue(e.target.value.length>64?'Input too long':e.target.value);setConfirmed(false);}}/></label>
 <label className="flex min-h-11 items-start gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" disabled={!valid} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>Confirm this value refers to the exact Maharashtra 2026–27 CAP State General Merit No. or Merit Score as selected and that the displayed historical pool is the intended scope. Not CAT, CMAT, All India merit, a category rank, raw exam marks or a different year.</span></label>
 <button type="button" className="min-h-11 rounded-xl border border-line font-bold sm:col-span-2" onClick={()=>{setMetric('');setValue('');setConfirmed(false);}}>Clear local inputs</button></div>
 <p className="mt-3 text-xs text-ink-soft">Merit number accepts a positive whole number; Merit Score accepts 0–100 with up to seven decimals. No truncation or rounding of inputs. Comparison is only for the displayed source page.</p>
 <div className="mt-4 grid gap-3 sm:grid-cols-2">{rows.map(r=>{
  const result=compareMhMba(r,metric,value,confirmed);
  return <article key={r.choiceCode} className="min-w-0 rounded-xl border border-line p-3"><h3 className="break-words font-extrabold text-ink">{r.institute}</h3><p className="mt-1 break-words text-sm text-ink-soft">{r.programme}</p><p className="text-xs text-ink-soft">Institute {r.instituteCode} · choice {r.choiceCode} · {r.category} · Stage-I</p><dl className="mt-3 grid grid-cols-2 gap-2 text-sm"><div className="rounded-lg bg-muted p-2"><dt>State General Merit No.</dt><dd className="font-extrabold">{r.rank.toLocaleString('en-IN')}</dd></div><div className="min-w-0 rounded-lg bg-muted p-2"><dt>Merit Score</dt><dd className="break-all font-extrabold">{r.score}</dd></div></dl>
  <p className="mt-2 text-sm font-semibold" aria-live="polite">{result==='uncompared'?'No numerical comparison':result==='equal'?'Equal to printed '+(metric==='merit'?'merit number':'merit score'):'Numerically '+result+' than printed '+(metric==='merit'?'merit number':'merit score')}</p>
  <a href={MH_MBA_SOURCE+'#page='+r.page} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Source PDF page {r.page} ↗</a><p className="text-xs text-ink-soft">Printed cell center: x {r.xCenterPt}, stage y {r.stageYCenterPt} pt</p>
  </article>;
 })}</div>
 </section>;
}
