'use client';
import {useRef,useState} from 'react';
import {SafeLink} from '@/components/shared/safe-link';
import type {OwnerEvidenceResponse} from '@/lib/evidence-responses';
import {saveEvidenceRequestAction} from '@/actions/evidence-requests.actions';
import {EVIDENCE_REQUEST_TOPICS,EVIDENCE_REQUEST_LABELS,MAX_EVIDENCE_REQUESTS,evidenceRequestKey,type EvidenceRequests,type EvidenceRequestTopic,type EvidenceRequestEntry} from '@/lib/evidence-requests';
type Option={id:string;name:string;sourceUrl:string;href:string};
const field='mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm';
export function EvidenceRequestPanel({savedId,initial,available,options=[],responses=[]}:{savedId:string;initial:EvidenceRequests|null;available:boolean;options?:Option[];responses?:OwnerEvidenceResponse[]|null}){
 const [requests,setRequests]=useState(initial??null),[scope,setScope]=useState('college'),[topic,setTopic]=useState<EvidenceRequestTopic>('fees'),[pending,setPending]=useState(false),[conflict,setConflict]=useState(false),[message,setMessage]=useState('');
 const locked=useRef(false);
 const option=options.find(item=>item.id===scope);
 const selected=scope==='college'?{scope:'college' as const,programmeId:null}:{scope:'programme' as const,programmeId:scope};
 const duplicate=requests?.entries.some(entry=>evidenceRequestKey(entry)===evidenceRequestKey({...selected,topic}));
 async function submit(operation:'request'|'remove',entry?:EvidenceRequestEntry){
   if(!requests||pending||conflict||locked.current)return;
   if(operation==='request'&&(!available||scope!=='college'&&!option||duplicate||requests.entries.length>=MAX_EVIDENCE_REQUESTS))return;
   const selection=entry?(entry.scope==='college'?{scope:'college' as const,programmeId:null}:{scope:'programme' as const,programmeId:entry.programmeId}):selected;
   locked.current=true;setPending(true);setMessage('');
   try{
     const result=await saveEvidenceRequestAction({operation,savedId,expectedRevision:requests.revision,selection,topic:entry?.topic??topic});
     if(result.ok){setRequests(result.data);setMessage(result.message??'Saved.');}
     else{setMessage(result.error);if(result.code==='CONFLICT'||result.code==='INTERNAL')setConflict(true);}
   }catch{setConflict(true);setMessage('Could not confirm this request. Reload your account board before retrying.');}
   finally{locked.current=false;setPending(false);}
 }
 return <section aria-label="Private public evidence requests" className="space-y-3 rounded-2xl border border-line bg-white p-4">
   <h4 className="font-extrabold text-navy-900">Request a public evidence review</h4>
   <p className="text-xs leading-relaxed text-ink-soft">If a public fact is missing or unclear, select the topic. Editors see only aggregate request counts for published scopes, not your identity. No free-text, direct message, or response timeline is promised. A separately published editor-reviewed source link may appear for a matching public scope. Removing this saved college or closing your account removes your requests.</p>
   {requests===null?<p role="alert" className="text-sm">Stored requests unavailable. No changes have been made.</p>:<>
     {requests.entries.length?<ul className="space-y-2">{requests.entries.map(entry=><li key={evidenceRequestKey(entry)} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3"><div className="min-w-0"><p className="font-bold text-sm break-words">{entry.programmeName??'This saved college'}</p><p className="text-xs">{EVIDENCE_REQUEST_LABELS[entry.topic]} · Requested for review</p><EvidenceResponseNotice match={responses?.find(row=>row.requestKey===evidenceRequestKey(entry))} unavailable={responses===null}/></div><button type="button" disabled={pending||conflict} onClick={()=>submit('remove',entry)} className="min-h-11 text-xs font-bold underline">Remove request</button></li>)}</ul>:null}
     {available?<form className="space-y-2 rounded-xl bg-navy-50/35 p-3" onSubmit={event=>{event.preventDefault();void submit('request');}}>
       <label className="block text-xs font-bold">Public evidence scope<select className={field} value={scope} disabled={pending||conflict} onChange={e=>setScope(e.target.value)}><option value="college">This saved college</option>{options.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
       {option?<SafeLink href={option.sourceUrl} className="min-h-11 text-xs font-bold underline">Current official programme source</SafeLink>:null}
       <label className="block text-xs font-bold">Evidence topic<select className={field} value={topic} disabled={pending||conflict} onChange={event=>setTopic(event.target.value as EvidenceRequestTopic)}>{EVIDENCE_REQUEST_TOPICS.map(value=><option key={value} value={value}>{EVIDENCE_REQUEST_LABELS[value]}</option>)}</select></label>
       {duplicate?<p role="status" className="text-xs">You already requested this exact scope and topic.</p>:null}
       {requests.entries.length>=MAX_EVIDENCE_REQUESTS?<p className="text-xs">Limit of twelve requests per saved college. Remove one before adding another.</p>:null}
       <button type="submit" className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white disabled:opacity-50" disabled={pending||conflict||Boolean(duplicate)||requests.entries.length>=MAX_EVIDENCE_REQUESTS||scope!=='college'&&!option}>Request review</button>
     </form>:<p className="text-xs text-ink-soft">Current public college is unavailable. You can remove previous requests, but cannot make a new request here.</p>}
   </>}
   {message?<p role="status" className="text-sm">{message}</p>:null}
 </section>;
}


function EvidenceResponseNotice({match,unavailable}:{match:OwnerEvidenceResponse|undefined;unavailable:boolean}){
 if(unavailable)return <p className="text-xs text-ink-soft">Response access temporarily unavailable. No response conclusion is inferred.</p>;
 if(!match)return <p className="text-xs text-ink-soft">No matching published source response shown. Refresh the board for updates.</p>;
 const response=match.response;
 return <div className="mt-2 rounded-lg bg-navy-50/40 p-2 text-xs">
   <p className="font-bold">{response.kind==='source_link'?'Editor-reviewed source link':'Unresolved source review'}</p>
   <p>Reviewed {response.reviewedOn} (India). {response.kind==='source_link'?'Check the institution’s current notice and exact scope. This link is not an independently verified admission or eligibility decision.':'No reviewed source is linked; this does not establish that the fact is false, unavailable or closed.'}</p>
   {response.sourceUrl?<SafeLink href={response.sourceUrl} className="min-h-11 font-bold underline">Open reviewed institutional source</SafeLink>:null}
 </div>;
}
