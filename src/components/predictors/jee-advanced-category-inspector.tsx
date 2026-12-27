'use client';
import {useState} from 'react';
import {JEE_CATEGORY_RANK_LISTS,parseCategoryMarks,findScoreRow,assessCategoryEdition,type BrowserCategoryEdition,type BrowserCategoryEvidence,type CategoryRankList} from '@/lib/jee-advanced-category-rank-client-data';

const fmt=(n:number)=>n.toLocaleString('en-IN');
function EditionBracket({edition,score}:{edition:BrowserCategoryEdition;score:number}){
 const assessment=assessCategoryEdition(edition,score);
 if(assessment.kind==='bracket')return <p className="mt-2 text-lg font-bold text-navy-700">{fmt(assessment.row[2])}–{fmt(assessment.row[3])}</p>;
 return <div className="mt-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
  {assessment.kind==='below-aggregate-minimum'?<><p className="font-bold">Below this edition’s qualifying aggregate</p><p>A score of {score} marks is below the published {edition.minimumAggregate}-mark minimum for this edition and rank list. The aggregate requirement could not be met in this historical edition.</p></>:assessment.kind==='no-lower-score-anchor'?<><p className="font-bold">No finite upper rank bound</p><p>The lowest sampled score is {edition.lowestSampledMark}; no sampled score below {score} marks is available to bound the upper rank. The aggregate minimum alone does not establish eligibility.</p></>:assessment.kind==='above-sampled-maximum'?<><p className="font-bold">Above this edition’s sampled score maximum</p><p>The highest sampled score is {edition.highestSampledMark}. No extrapolation or assumed rank 1 is shown.</p></>:<p className="font-bold">No finite observed bracket for this exact score.</p>}
 </div>;
}
export function JeeAdvancedCategoryInspector({categories}:{categories:readonly BrowserCategoryEvidence[]}){
 const [list,setList]=useState<CategoryRankList|''>('');
 const [input,setInput]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const score=parseCategoryMarks(input);
 const selected=categories.find(c=>c.rankList===list);
 const ready=selected!==undefined&&score!==null&&confirmed;
 const row=ready?findScoreRow(selected.calibrated,score):undefined;
 const support=selected?.calibrated.length?{min:selected.calibrated[0]![0],max:selected.calibrated.at(-1)![1]}:null;
 return <>
 <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="category-form-title">
 <h2 id="category-form-title" className="text-xl font-extrabold text-ink">Inspect one exact historical rank list</h2>
 <p className="mt-2 text-sm text-ink-soft">Aggregate marks out of 360 are not sufficient to establish eligibility. A ranked candidate must appear in both papers and satisfy the applicable category and subject-wise criteria for the exact list.</p>
 <div className="mt-4 grid gap-3 sm:grid-cols-2">
 <label className="grid gap-1 text-sm font-bold text-ink">Exact published rank list<select value={list} onChange={e=>{const v=JEE_CATEGORY_RANK_LISTS.find(x=>x===e.target.value);setList(v??'');setConfirmed(false);}} className="min-h-12 min-w-0 rounded-xl border border-line bg-card px-3"><option value="">Choose a rank list</option>{JEE_CATEGORY_RANK_LISTS.map(v=><option key={v} value={v}>{v}</option>)}</select></label>
 <label className="grid gap-1 text-sm font-bold text-ink">Aggregate marks (0–360)<input type="text" inputMode="numeric" autoComplete="off" value={input} aria-invalid={input.length>0&&score===null} aria-describedby="category-score-help" onChange={e=>{setInput(e.target.value.length>64?'Input too long':e.target.value);setConfirmed(false);}} className="min-h-12 min-w-0 rounded-xl border border-line bg-card px-3"/></label>
 <p id="category-score-help" className="text-xs text-ink-soft sm:col-span-2">Whole-number marks only. Your marks stay in this browser component and are not submitted.</p>
 <label className="flex min-h-11 items-start gap-2 text-sm font-semibold sm:col-span-2"><input type="checkbox" checked={confirmed} disabled={!selected||score===null} onChange={e=>setConfirmed(e.target.checked)} className="mt-1 h-5 w-5 shrink-0"/><span>I am interpreting this score only for a candidate eligible for ranking in the exact selected rank list. This does not prove eligibility or future admission.</span></label>
 </div>
 <div role="status" aria-live="polite" aria-atomic="true" className="mt-4">{!ready&&(input.length>0||list)?<p className="rounded-xl bg-amber-50 p-3 text-sm font-bold text-amber-900">Select one exact rank list, enter one valid whole-number aggregate mark and confirm the eligibility condition. Malformed input is not accepted.</p>:ready?<div className="rounded-xl border border-line p-4"><p className="font-bold">{list} · {score} marks · conditional on exact rank-list eligibility</p>{row?<><p className="mt-2 text-sm text-ink-soft">Frozen historical interval from prior editions</p><p className="mt-1 text-2xl font-extrabold text-navy-700">{fmt(row[2])}–{fmt(row[3])}</p><p className="mt-2 text-sm">At exactly {score} marks in the held-out 2026 report: {row[4]?row[5]+'/'+row[4]+' sampled ranks inside the interval.':'no sampled rank at this score; the interval was not directly tested at these marks.'} This is a historical bracket, not a 2027 prediction.</p></>:<p className="mt-2 text-sm font-semibold">{list==='CRL-PwD'?'CRL-PwD has only sparse historical anchors; no cross-year model.':support&&(score<support.min||score>support.max)?'No cross-year historical interval for this score: '+score+' marks is '+(score<support.min?'below':'above')+' the common prior score support of '+support.min+'–'+support.max+' marks.':'No supported cross-year historical interval for this exact score.'}</p>}</div>:null}</div>
 </section>
 {ready&&<section aria-labelledby="edition-brackets" className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 id="edition-brackets" className="text-xl font-extrabold text-ink">Historical brackets by edition · {list}</h2><p className="mt-2 text-sm text-ink-soft">Rank-list inclusion minima are each edition’s final published qualifying marks, not a seat cutoff. The bracket uses strict score anchors and cannot resolve ties or extrapolate beyond a table.</p><ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{selected.editions.map(c=><li key={c.year} className="rounded-xl border border-line p-3"><h3 className="font-extrabold text-ink">{c.year} · {list}</h3><EditionBracket edition={c} score={score}/><p className="mt-1 text-sm">Final qualifying minima: {c.minimumEachSubject} each subject · {c.minimumAggregate} aggregate</p><p className="mt-1 text-xs text-ink-soft">{c.anchorCount} source anchors · sampled scores {c.lowestSampledMark}–{c.highestSampledMark} · PDF page{c.sourceStartPage===c.sourceEndPage?" ":"s "}{c.sourceStartPage}{c.sourceStartPage!==c.sourceEndPage?"–"+c.sourceEndPage:""}</p><div className="mt-2 flex flex-wrap gap-2"><a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Official rank table ↗</a><a href={c.qualifyingSourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Qualifying minima ↗</a></div></li>)}</ul></section>}
 </>;
}
