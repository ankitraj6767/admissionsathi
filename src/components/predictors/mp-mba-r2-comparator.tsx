'use client';
import {useState} from 'react';
import {compareMpMbaRank,parseMpMbaRank,type MpMbaRow} from '@/lib/mp-mba-r2-scope';
export function MpMbaComparator({rows}:{rows:MpMbaRow[]}){
 const [selected,setSelected]=useState(''),[raw,setRaw]=useState(''),[confirmed,setConfirmed]=useState(false);
 const row=rows.find(r=>String(r[1])===selected),valid=parseMpMbaRank(raw)!==null;
 const result=compareMpMbaRank(row,raw,confirmed);
 const ctrl='min-h-12 min-w-0 rounded-xl border border-line bg-card px-3 focus-visible:ring-2 focus-visible:ring-navy-500';
 return <section className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 className="text-xl font-extrabold text-ink">Inspect an exact historical source row</h2><p className="mt-2 text-sm text-ink-soft">Optional comparison only if you know the identical historical MP DTE Round II CMAT-based rank scope. No national CMAT AIR, percentile, score or current-year rank. Your entered value stays in browser state.</p><div className="mt-4 grid gap-3">
 <label className="grid gap-1 text-sm font-bold">Source serial<select className={ctrl} value={selected} onChange={e=>{setSelected(e.target.value);setRaw('');setConfirmed(false);}}><option value="">Choose exact row from this page</option>{rows.map(r=><option key={r[1]} value={r[1]}>{r[1]} · {r[2]} · {r[5]} · FW {r[4]} · {r[8]} → {r[9]} · {r[10]||'blank domicile'}</option>)}</select></label>
 {row&&<p className="rounded-xl bg-muted p-3 text-sm font-semibold">Printed opening {row[6]} · closing {row[7]} · total allotted {row[11]} · domicile {row[10]||'blank (not interpreted)'} · PDF p.{row[0]}, row {row[1]}.</p>}
 <label className="grid gap-1 text-sm font-bold">Optional identical historical rank<input className={ctrl} type="text" inputMode="numeric" autoComplete="off" value={raw} disabled={!row} aria-invalid={raw!==''&&!valid} onChange={e=>{setRaw(e.target.value.length>64?'Input too long':e.target.value);setConfirmed(false);}}/></label>
 <label className="flex min-h-11 items-start gap-2 text-sm font-semibold"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={confirmed} disabled={!row||!valid} onChange={e=>setConfirmed(e.target.checked)}/><span>Confirm identical 2025 MP DTE MBA Round II rank scope, institute, branch, FW, eligible and allotted categories and domicile labels. Do not compare a national rank or infer eligibility from these labels.</span></label>
 <button type="button" className="min-h-11 rounded-xl border border-line font-bold" onClick={()=>{setSelected('');setRaw('');setConfirmed(false);}}>Clear local inputs</button>
 </div><p role="status" className="mt-3 text-sm font-semibold">{result===null?'No numerical comparison.':result==='within'?'Numerically within the printed inclusive opening-to-closing interval. Historical observation only.':result==='below'?'Numerically below the printed opening rank. Historical observation only.':'Numerically above the printed closing rank. Historical observation only.'}</p></section>;
}
