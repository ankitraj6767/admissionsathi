'use client';
import {useState} from 'react';
import {LAW_GLC_CELL_COLUMNS,parseGlcCell,parseGlcRank,parseGlcScore,compareGlcCell} from '@/lib/maharashtra-law-glc-scope';
type Props={rows:string[][]};
export function GlcCutoffComparator({rows}:Props){
 const [row,setRow]=useState(''),[column,setColumn]=useState(''),[metric,setMetric]=useState<'rank'|'score'|''>(''),[value,setValue]=useState(''),[confirmed,setConfirmed]=useState(false);
 const selected=row!==''&&column!==''?rows[Number(row)]?.[Number(column)+3]:undefined,cell=selected?parseGlcCell(selected):null,quota=row!==''?rows[Number(row)]?.[1]:'';
 const usable=cell?.status==='printed'&&cell.rank>0&&['MS','MH','OMS'].includes(quota),valid=metric==='rank'?parseGlcRank(value)!==null:metric==='score'?parseGlcScore(value)!==null:false;
 const result=selected?compareGlcCell(selected,quota,metric,value,confirmed):null;
 const ctrl='min-h-12 min-w-0 rounded-xl border border-line bg-card px-3 focus-visible:ring-2 focus-visible:ring-navy-500';
 function change(){setConfirmed(false);setValue('');setMetric('');}
 return <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="glc-compare">
 <h2 id="glc-compare" className="text-xl font-extrabold text-ink">Inspect one exact printed cutoff cell locally</h2><p className="mt-2 text-sm text-ink-soft">Choose the literal quota/category row and seat column, then optionally inspect either the printed score or merit number in this exact historical division and round. No general rank prediction or admission decision. Your values stay only in browser state.</p><div className="mt-4 grid gap-3 sm:grid-cols-2">
 <label className="grid gap-1 text-sm font-bold">Printed quota and category<select className={ctrl} value={row} onChange={e=>{setRow(e.target.value);setColumn('');change();}}><option value="">Select exact source row</option>{rows.map((r,i)=><option value={i} key={r[1]+'|'+r[2]}>{r[1]} · {r[2]}</option>)}</select></label>
 <label className="grid gap-1 text-sm font-bold">Printed seat column<select className={ctrl} value={column} disabled={row===''} onChange={e=>{setColumn(e.target.value);change();}}><option value="">Select column</option>{LAW_GLC_CELL_COLUMNS.map((c,i)=><option key={c} value={i}>{c}</option>)}</select></label>
 {selected&&<p className="rounded-xl bg-muted p-3 text-sm font-semibold sm:col-span-2">Printed cell: {selected}. {cell?.status==='blank'?'Not reported. No comparison.':usable?'Exact source value only.':'Rank zero or unsupported source quota; comparison withheld.'}</p>}
 <label className="grid gap-1 text-sm font-bold">Exact comparison metric<select className={ctrl} disabled={!usable} value={metric} onChange={e=>{setMetric(e.target.value==='rank'?'rank':e.target.value==='score'?'score':'');setValue('');setConfirmed(false);}}><option value="">No comparison</option><option value="rank">Same-round printed merit number</option><option value="score">Literal printed score</option></select></label>
 <label className="grid gap-1 text-sm font-bold">Optional exact historical value<input type="text" disabled={!metric} inputMode={metric==='score'?'decimal':'numeric'} autoComplete="off" className={ctrl} value={value} aria-invalid={value!==''&&!valid} onChange={e=>{setValue(e.target.value.length>64?'Input too long':e.target.value);setConfirmed(false);}}/></label>
 <label className="flex min-h-11 items-start gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={confirmed} disabled={!usable||!valid} onChange={e=>setConfirmed(e.target.checked)}/><span>Confirm exact historical CAP round, programme division, quota, category, seat column and selected score/merit-number prefix. Not CLAT AIR, national rank, another law-course year, a different CAP round or score conversion.</span></label>
 <button type="button" className="min-h-11 rounded-xl border border-line font-bold sm:col-span-2" onClick={()=>{setRow('');setColumn('');change();}}>Clear local inputs</button>
 </div><div className="mt-3 text-sm font-semibold" role="status">{result===null?'No numerical comparison.':result==='equal'?'Equal to printed '+(metric==='rank'?'merit number':'score'): 'Numerically '+result+' than printed '+(metric==='rank'?'merit number':'score')+'. This is a historical numerical observation only.'}</div>
 </section>;
}
