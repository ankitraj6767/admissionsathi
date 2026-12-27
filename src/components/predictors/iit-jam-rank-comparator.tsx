'use client';
import {useState} from 'react';
import {JAM_CATEGORIES,JAM_PAPER_NAMES,parseJamAir,compareJamAir,type JamScope,type JamCategory,type JamScopedRow} from '@/lib/iit-jam-rank-scope';
const cls='min-h-12 min-w-0 rounded-xl border border-line bg-card px-3 focus-visible:ring-2 focus-visible:ring-navy-500';
const explanations={'not-reported':'Not reported · no comparison','uncompared':'No AIR comparison','numerically-before-opening':'Numerically before printed opening AIR','numerically-after-closing':'Numerically after printed closing AIR','inside-printed-range':'Within printed historical AIR range'} as const;
export function IitJamRankComparator({scope,rows}:{scope:JamScope;rows:JamScopedRow[]}){
 const [category,setCategory]=useState<JamCategory|''>(''),[air,setAir]=useState(''),[confirmed,setConfirmed]=useState(false),[page,setPage]=useState(0);
 const idx=JAM_CATEGORIES.indexOf(category as JamCategory),parsed=parseJamAir(air);
 const numeric=idx<0?0:rows.filter(r=>r.pairs[idx]!==null).length;
 const pageSize=24,pageCount=Math.ceil(rows.length/pageSize);
 return <section aria-labelledby="jam-evidence-tool" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
 <h2 id="jam-evidence-tool" className="text-xl font-extrabold text-ink">Compare official historical AIR · Round {scope.round} · {JAM_PAPER_NAMES[scope.paper]} ({scope.paper})</h2><p className="mt-2 text-sm text-ink-soft">Choose the exact printed seat category. Enter a JAM 2026 All India Rank in this same paper if you want a purely numerical historical comparison. Category and AIR stay only in this component, not in the URL or storage. No admission or seat-eligibility decision is made.</p>
 <div className="mt-4 grid gap-3 sm:grid-cols-2">
 <label className="grid gap-1 text-sm font-bold">Exact printed seat category<select className={cls} value={category} onChange={e=>{const x=e.target.value as JamCategory;setCategory(JAM_CATEGORIES.includes(x)?x:'');setConfirmed(false);setPage(0);}}><option value="">Choose category</option>{JAM_CATEGORIES.map(c=><option key={c}>{c}</option>)}</select></label>
 <label className="grid gap-1 text-sm font-bold">Optional JAM 2026 All India Rank (same paper)<input className={cls} type="text" inputMode="numeric" autoComplete="off" value={air} aria-invalid={air!==''&&parsed===null} onChange={e=>{setAir(e.target.value.length>64?'Input too long':e.target.value);setConfirmed(false);}}/></label>
 <label className="flex min-h-11 items-start gap-2 text-sm font-semibold sm:col-span-2"><input className="mt-1 h-5 w-5 shrink-0" type="checkbox" disabled={idx<0||parsed===null} checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>Confirm this is the exact JAM 2026 AIR (not a category rank, marks, percentile or another paper/year), and that the selected historical seat category is the intended scope. Programme-specific MEQ and document eligibility still require official verification.</span></label>
 <button type="button" className="min-h-11 rounded-xl border border-line font-bold sm:col-span-2" onClick={()=>{setCategory('');setAir('');setConfirmed(false);setPage(0);}}>Clear local inputs</button></div>
 <p className="mt-4 text-sm text-ink-soft" role="status">{idx<0?'Choose an exact category to inspect the printed table.':numeric+' reported pairs · '+(rows.length-numeric)+' paired hyphens (not reported) · '+rows.length+' programme-paper rows.'}{air&&parsed===null?' Enter a positive whole-number AIR without prefixes, decimals or other characters.':''}</p>
 {idx>=0&&<><div className="mt-4 grid gap-3 sm:grid-cols-2">{rows.slice(page*pageSize,(page+1)*pageSize).map(row=>{
  const p=row.pairs[idx],comparison=compareJamAir(p,parsed,confirmed);
  return <article key={row.csvRow} className="min-w-0 rounded-xl border border-line p-3"><h3 className="break-words font-extrabold text-ink">{row.institute}</h3><p className="mt-1 break-words text-sm text-ink-soft">{row.programme}</p><p className="mt-1 text-xs font-semibold text-ink-soft">Course ID {row.code} · {scope.paper} · {category}</p>
   <dl className="mt-3 grid grid-cols-2 gap-2 text-sm"><div className="rounded-lg bg-muted p-2"><dt>Opening AIR</dt><dd className="font-extrabold">{p?p[0].toLocaleString('en-IN'):'Not reported'}</dd></div><div className="rounded-lg bg-muted p-2"><dt>Closing AIR</dt><dd className="font-extrabold">{p?p[1].toLocaleString('en-IN'):'Not reported'}</dd></div></dl>
   <p className="mt-2 text-sm font-semibold">{explanations[comparison]}</p><p className="mt-2 text-xs text-ink-soft">Source CSV row {row.csvRow} · MEQ workbook Sheet1 row {row.meqRow}</p>
  </article>;
 })}</div><nav aria-label="Historical evidence pages" className="mt-4 flex flex-wrap items-center gap-2 text-sm"><button type="button" className="min-h-11 rounded-xl border border-line px-3 font-bold disabled:opacity-50" disabled={page===0} onClick={()=>setPage(p=>Math.max(0,p-1))}>Previous</button><span>Page {page+1} of {pageCount}</span><button type="button" className="min-h-11 rounded-xl border border-line px-3 font-bold disabled:opacity-50" disabled={page+1>=pageCount} onClick={()=>setPage(p=>Math.min(pageCount-1,p+1))}>Next</button></nav></>}
 </section>;
}
