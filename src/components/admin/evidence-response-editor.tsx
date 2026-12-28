'use client';
import {useRef,useState} from 'react';
import {SafeLink} from '@/components/shared/safe-link';
import {changeEvidenceResponseAction} from '@/actions/admin/evidence-response.actions';
import type {EvidenceResponseEditorView,EvidenceResponseSelection,EvidenceResponseContent} from '@/lib/evidence-responses';

const field='mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm';
function State({label,value}:{label:string;value:EvidenceResponseContent|null}){
 return <div className="rounded-xl border border-line p-3"><p className="text-xs font-bold">{label}</p>{value?<><p className="text-sm">{value.kind==='source_link'?'Editor-reviewed source link':'Unresolved — no reviewed source linked'} · Reviewed {value.reviewedOn}</p>{value.sourceUrl?<SafeLink href={value.sourceUrl} className="min-h-11 text-xs font-bold underline">Inspect source</SafeLink>:null}</>:<p className="text-sm text-ink-soft">No current matching record</p>}</div>;
}
export function EvidenceResponseEditor({selection,initial,canPublish}:{selection:EvidenceResponseSelection;initial:EvidenceResponseEditorView;canPublish:boolean}){
 const [state,setState]=useState(initial),[kind,setKind]=useState<EvidenceResponseContent['kind']>(initial.draft?.kind??'source_link'),[sourceUrl,setSourceUrl]=useState(initial.draft?.sourceUrl??''),[reviewedOn,setReviewedOn]=useState(initial.draft?.reviewedOn??''),[pending,setPending]=useState(false),[conflict,setConflict]=useState(false),[message,setMessage]=useState('');
 const lock=useRef(false);
 // Publishing uses the persisted draft, not the editable inputs. Require
 // the visible draft fields to agree with that exact reviewed snapshot.
 const unstaged=Boolean(state.draft&&(kind!==state.draft.kind||reviewedOn!==state.draft.reviewedOn||
   (kind==='source_link'&&sourceUrl!==state.draft.sourceUrl)));
 function restoreDraft(draft:EvidenceResponseContent){
   setKind(draft.kind);setSourceUrl(draft.sourceUrl??'');setReviewedOn(draft.reviewedOn);
 }
 async function change(operation:'stage'|'publish'|'withdraw'){
   if(lock.current||pending||conflict||operation!=='stage'&&!canPublish||operation==='publish'&&(!state.draft||unstaged)||operation==='withdraw'&&!state.published)return;
   lock.current=true;setPending(true);setMessage('');
   try{
     const result=await changeEvidenceResponseAction({operation,selection,expectedRevision:state.revision,...(operation==='stage'?{response:{kind,sourceUrl:kind==='source_link'?sourceUrl:null,reviewedOn}}:{})});
     if(result.ok){setState(result.data);if(operation==='stage'&&result.data.draft)restoreDraft(result.data.draft);setMessage(result.message??'Saved.');}else{setMessage(result.error);if(result.code==='CONFLICT'||result.code==='INTERNAL')setConflict(true);}
   }catch{setConflict(true);setMessage('Could not confirm the action. Reload the current editor before retrying.');}
   finally{lock.current=false;setPending(false);}
 }
 return <section aria-label="Evidence response editor" className="space-y-3 rounded-2xl border border-line bg-white p-4">
 <h3 className="font-extrabold">Separate source review response</h3>
 <p className="text-xs leading-relaxed text-ink-soft">Only current reviewed institutional domains are accepted (HTTPS, no credential, query or fragment). No copied answer text, owner details, outreach, canonical catalogue update, or admission guarantee. Staging does not alter the published response. A separate publish permission and action are required.</p>
 <div className="grid gap-2 md:grid-cols-2"><State label="Current draft (editor only)" value={state.draft}/><State label="Published response (matching requests only)" value={state.published}/></div>
 <form className="space-y-2" onSubmit={event=>{event.preventDefault();void change('stage');}}>
 <label className="block text-xs font-bold">Review disposition<select className={field} value={kind} disabled={pending||conflict} onChange={e=>setKind(e.target.value as EvidenceResponseContent['kind'])}><option value="source_link">Official institutional source link</option><option value="unresolved">Unresolved — no reviewed source</option></select></label>
 {kind==='source_link'?<label className="block text-xs font-bold">Official institutional HTTPS source URL<input type="url" required maxLength={700} className={field} value={sourceUrl} disabled={pending||conflict} onChange={e=>setSourceUrl(e.target.value)}/></label>:null}
 <label className="block text-xs font-bold">Date you reviewed the source (India)<input type="date" required className={field} value={reviewedOn} disabled={pending||conflict} onChange={e=>setReviewedOn(e.target.value)}/></label>
 <p aria-live="polite" aria-atomic="true" className="text-xs font-semibold text-orange-700">{unstaged?'The form has unstaged edits. Stage them or discard local edits before publishing the saved draft.':''}</p>
 {unstaged&&state.draft?<button type="button" disabled={pending||conflict} onClick={()=>{if(!lock.current&&state.draft)restoreDraft(state.draft);}} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold disabled:opacity-50">Discard unstaged edits</button>:null}
 <button type="submit" disabled={pending||conflict} className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white disabled:opacity-50">Stage private draft</button>
 </form>
 {canPublish?<div className="flex flex-wrap gap-2"><button type="button" disabled={pending||conflict||!state.draft||unstaged} onClick={()=>change('publish')} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold disabled:opacity-50">Publish saved draft</button><button type="button" disabled={pending||conflict||!state.published} onClick={()=>change('withdraw')} className="min-h-11 rounded-xl border border-line px-4 text-sm font-bold disabled:opacity-50">Withdraw published response</button></div>:<p className="text-xs">Publish permission is required to release any draft.</p>}
 {message?<p role="status" className="text-sm">{message}</p>:null}
 </section>;
}
