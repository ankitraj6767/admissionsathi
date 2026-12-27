'use client';
import { useEffect,useRef,useState } from 'react';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { SafeLink } from '@/components/shared/safe-link';
import { saveApplicationProgressAction } from '@/actions/application-progress.actions';
import { APPLICATION_PROGRESS_STATUSES,APPLICATION_PROGRESS_LABELS,MAX_TRACKED_PROGRAMMES,type ApplicationProgress,type ApplicationProgressStatus } from '@/lib/application-progress';
type Option={id:string;name:string;sourceUrl:string;href:string};
type Review={kind:'switch';id:string}|{kind:'remove';id:string;name:string};
const field='mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm';
export function ApplicationProgressPanel({savedId,initial,options=[]}:{savedId:string;initial:ApplicationProgress|null;options?:Option[]}){
 const [progress,setProgress]=useState(initial??null),[selected,setSelected]=useState(''),[status,setStatus]=useState<ApplicationProgressStatus>('considering'),[submittedOn,setSubmitted]=useState(''),[followUpOn,setFollowUp]=useState('');
 const locked=useRef(false),cancelReviewButton=useRef<HTMLButtonElement>(null),programmeSelect=useRef<HTMLSelectElement>(null),headingRef=useRef<HTMLHeadingElement>(null),reviewTrigger=useRef<HTMLElement|null>(null);
 const [review,setReview]=useState<Review|null>(null);
 useEffect(()=>{if(review)cancelReviewButton.current?.focus();},[review]);
 const [pending,setPending]=useState(false),[message,setMessage]=useState(''),[conflict,setConflict]=useState(false);
 const savedSelection=progress?.entries.find(r=>r.programmeId===selected);
 const dirty=Boolean(selected&&(status!==(savedSelection?.status??'considering')||submittedOn!==(savedSelection?.submittedOn??'')||followUpOn!==(savedSelection?.followUpOn??'')));
 const blocked=pending||conflict||review!==null;
 function choose(id:string){setSelected(id);const existing=progress?.entries.find(r=>r.programmeId===id);setStatus(existing?.status??'considering');setSubmitted(existing?.submittedOn??'');setFollowUp(existing?.followUpOn??'');}
 function requestChoose(id:string,trigger:HTMLElement){
   if(blocked||locked.current||id===selected)return;
   if(dirty){reviewTrigger.current=trigger;setReview({kind:'switch',id});return;}
   choose(id);
 }
 function requestRemove(id:string,name:string,trigger:HTMLElement){
   if(blocked||locked.current)return;
   reviewTrigger.current=trigger;setReview({kind:'remove',id,name});
 }
 function cancelReview(){
   setReview(null);
   requestAnimationFrame(()=>reviewTrigger.current?.focus());
 }
 function confirmReview(){
   if(!review||pending||conflict||locked.current)return;
   const confirmed=review;
   setReview(null);
   if(confirmed.kind==='switch'){choose(confirmed.id);requestAnimationFrame(()=>programmeSelect.current?.focus());}
   else void mutate('remove',confirmed.id);
 }
 async function mutate(operation:'save'|'remove',programmeId:string){
   if(!progress||pending||conflict||locked.current)return;
   locked.current=true;setPending(true);setMessage('');
   try{
    const input={operation,savedId,programmeId,expectedRevision:progress.revision,...(operation==='save'?{status,submittedOn,followUpOn}:{})};
    const result=await saveApplicationProgressAction(input);
    if(!result.ok){setMessage(result.error);if(result.code==='CONFLICT'||result.code==='INTERNAL')setConflict(true);}
    else{setProgress(result.data);setMessage(result.message??'Saved.');if(operation==='remove'){if(selected===programmeId)choose('');requestAnimationFrame(()=>headingRef.current?.focus());}}
   }catch{setConflict(true);setMessage('Could not confirm the change. Keep your draft and reload the latest account progress before retrying.');}
   finally{locked.current=false;setPending(false);}
 }
 const option=options.find(item=>item.id===selected);
 const canAdd=Boolean(progress&&(progress.entries.length<MAX_TRACKED_PROGRAMMES||progress.entries.some(row=>row.programmeId===selected)));
 return <section className="space-y-3 rounded-2xl border border-line bg-white p-4" aria-label="Private application progress">
 <h4 ref={headingRef} tabIndex={-1} className="font-extrabold text-navy-900">Your application progress</h4>
 <p className="text-xs leading-relaxed text-ink-soft">Optional, private, saved to your account for this saved college. Statuses and dates are your own reports, not verified institution decisions or deadlines. No applications are sent, payments taken, or reminders delivered. Remove individual progress records before removing this saved college.</p>
 {progress===null?<p role="alert" className="text-sm text-ink-soft">Stored progress is unavailable. No changes have been made.</p>:<>
 <ul className="space-y-2">{progress.entries.map(row=>{
  const current=options.find(o=>o.id===row.programmeId);
  return <li key={row.programmeId} className="rounded-xl border border-line p-3">
   <p className="font-bold break-words">{row.programmeName}</p><p className="text-sm">{APPLICATION_PROGRESS_LABELS[row.status]}</p>
   <p className="text-xs text-ink-soft">Reported submitted date: {row.submittedOn||'Not entered'} · Personal follow-up: {row.followUpOn||'Not entered'}</p>
   {current?<div className="flex flex-wrap gap-3"><SafeLink href={current.sourceUrl} className="min-h-11 text-xs font-bold underline">Official programme source</SafeLink><Link href={current.href} className="min-h-11 text-xs font-bold underline">Exact programme record</Link><button type="button" disabled={blocked} aria-label={'Edit '+row.programmeName} onClick={event=>requestChoose(row.programmeId,event.currentTarget)} className="min-h-11 text-xs font-bold underline">Edit</button></div>:<p className="text-xs text-ink-soft">Current reviewed programme not available on this page. Previous private progress remains; you can remove it.</p>}
   <button type="button" disabled={blocked} aria-label={'Remove this programme progress for '+row.programmeName} onClick={event=>requestRemove(row.programmeId,row.programmeName,event.currentTarget)} className="min-h-11 text-xs font-bold text-navy-700 underline">Remove this programme progress</button>
  </li>;
 })}</ul>
 {options.length?<form className="space-y-3 rounded-xl bg-navy-50/35 p-3" onSubmit={event=>{event.preventDefault();if(option&&canAdd&&!blocked)void mutate('save',option.id);}}>
 <label className="block text-xs font-bold">Exact reviewed programme<select ref={programmeSelect} className={field} value={selected} disabled={blocked} onChange={e=>requestChoose(e.target.value,e.currentTarget)}><option value="">Choose a programme</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
 <p className="text-xs text-ink-soft">Options are limited to the first five current programme records on this saved-college board that match reviewed sources.</p>
 {option?<><SafeLink href={option.sourceUrl} className="min-h-11 text-xs font-bold underline">Confirm official programme and admission scope</SafeLink><label className="block text-xs font-bold">Your reported stage<select className={field} disabled={blocked} value={status} onChange={e=>setStatus(e.target.value as ApplicationProgressStatus)}>{APPLICATION_PROGRESS_STATUSES.map(s=><option key={s} value={s}>{APPLICATION_PROGRESS_LABELS[s]}</option>)}</select></label>
 <div className="grid gap-2 sm:grid-cols-2"><label className="block text-xs font-bold">Reported submission date (optional)<input type="date" className={field} value={submittedOn} disabled={blocked} onChange={e=>setSubmitted(e.target.value)}/></label><label className="block text-xs font-bold">Personal follow-up date (optional)<input type="date" className={field} value={followUpOn} disabled={blocked} onChange={e=>setFollowUp(e.target.value)}/></label></div>
 {!canAdd?<p className="text-xs text-ink-soft">Up to five programme progress records per saved college. Remove one before adding another.</p>:null}
 <button type="submit" className="min-h-11 rounded-xl bg-navy px-4 py-2 text-sm font-bold text-white disabled:opacity-50" disabled={blocked||!canAdd}>Save private progress</button></>:null}
 </form>:<p className="text-xs text-ink-soft">No exact reviewed programme available among the current first five records. Check official programme listings; no new progress can be created here.</p>}
 </>}
 {review?<section className="rounded-xl border border-orange-200 bg-orange-50 p-3" aria-label={review.kind==='switch'?'Review unsaved progress':'Review progress removal'}>
 <p className="text-sm font-bold">{review.kind==='switch'?'You have unsaved changes to your reported stage or dates.':`Remove saved progress for ${review.name}?`}</p>
 <p className="mt-1 text-xs leading-relaxed text-ink">{review.kind==='switch'?'Switching will discard only the unsaved draft. Your previously saved record remains unchanged.':`This removes the saved stage and dates for this programme only.${dirty&&selected===review.id?' Your unsaved draft for this programme will also be discarded if removal succeeds.':''} Your saved college and other progress remain.`}</p>
 <div className="mt-2 flex flex-wrap gap-2">
 <button ref={cancelReviewButton} type="button" onClick={cancelReview} className="min-h-11 rounded-xl border border-line bg-white px-3 text-sm font-bold">{review.kind==='switch'?'Keep editing':'Keep saved progress'}</button>
 <button type="button" onClick={confirmReview} className="min-h-11 rounded-xl bg-navy px-3 text-sm font-bold text-white">{review.kind==='switch'?'Discard draft and switch':'Confirm remove progress'}</button>
 </div></section>:null}
 {message?<p role="status" className="text-sm">{message}</p>:null}
 {conflict?<p className="text-xs text-ink-soft">Your draft is still in this form. Copy the dates and status before reloading. Do not overwrite a newer account record.</p>:null}
 </section>;
}
