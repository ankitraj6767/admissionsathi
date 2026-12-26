'use client';
import { useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { addProgrammeComparisonId, parseProgrammeComparisonIds, programmeComparisonHref, PROGRAMME_COMPARE_STORAGE } from '@/lib/programme-comparison';

function readIds(): string[] {
 try { return parseProgrammeComparisonIds(sessionStorage.getItem(PROGRAMME_COMPARE_STORAGE))??[]; }
 catch { return []; }
}
function store(ids:readonly string[]) {try{sessionStorage.setItem(PROGRAMME_COMPARE_STORAGE,ids.join(','));}catch{/* optional browser storage */}}
export function CompareProgrammeButton({ id }: { id:string }) {
 const [full,setFull]=useState(false);
 return <div className="space-y-1">
   <button type="button" className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700" onClick={()=>{
     const next=addProgrammeComparisonId(readIds(),id);
     if(!next){setFull(true);return;}
     store(next); window.location.assign(programmeComparisonHref(next));
   }}>Compare programme</button>
   {full?<p role="status" className="text-xs text-ink-soft">Four programmes selected. <Link href={programmeComparisonHref(readIds())} className="font-bold underline">Open comparison</Link> to remove one.</p>:null}
 </div>;
}
export function AddProgrammeFromComparison({ ids }: { ids:string[] }) {
 return <Link href="/colleges" onClick={()=>store(ids)} className="inline-flex min-h-11 items-center rounded-xl bg-navy px-4 text-sm font-bold text-white">Browse colleges for another programme</Link>;
}
export function RemoveComparedProgramme({ ids,id }: {ids:string[];id:string}) {
 const next=ids.filter(value=>value!==id);
 return <Link href={programmeComparisonHref(next)} onClick={()=>store(next)} className="inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Remove this programme</Link>;
}
