import {z} from 'zod';
export const MAX_EVIDENCE_REQUESTS=12;
export const EVIDENCE_REQUEST_TOPICS=['fees','admission_notice','cutoff','placement','recognition','facility'] as const;
export type EvidenceRequestTopic=(typeof EVIDENCE_REQUEST_TOPICS)[number];
export const EVIDENCE_REQUEST_LABELS:Record<EvidenceRequestTopic,string>={fees:'Fee schedule',admission_notice:'Admission notice or dates',cutoff:'Historical cutoff evidence',placement:'Placement cohort evidence',recognition:'Recognition or accreditation',facility:'Campus or facility evidence'};
export const EVIDENCE_REQUEST_INDEX='saved_evidence_request_scope_v1';
export const EVIDENCE_REQUEST_PARTIAL={'evidenceRequests.entries.0':{$exists:true}} as const;
const id=z.string().regex(/^[0-9a-f]{24}$/i);
const topic=z.enum(EVIDENCE_REQUEST_TOPICS);
const scope=z.discriminatedUnion('scope',[z.object({scope:z.literal('college'),programmeId:z.null()}).strict(),z.object({scope:z.literal('programme'),programmeId:id}).strict()]);
export const evidenceRequestEntrySchema=z.discriminatedUnion('scope',[
 z.object({scope:z.literal('college'),programmeId:z.null(),programmeName:z.null(),topic}).strict(),
 z.object({scope:z.literal('programme'),programmeId:id,programmeName:z.string().min(1).max(220),topic}).strict(),
]);
export type EvidenceRequestEntry=z.infer<typeof evidenceRequestEntrySchema>;
export const evidenceRequestKey=(entry:Pick<EvidenceRequestEntry,'scope'|'programmeId'|'topic'>)=>[entry.scope,entry.programmeId?.toLowerCase()??'',entry.topic].join(':');
export const evidenceRequestsSchema=z.object({revision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-1),entries:z.array(evidenceRequestEntrySchema).max(MAX_EVIDENCE_REQUESTS)}).strict()
 .refine(value=>new Set(value.entries.map(evidenceRequestKey)).size===value.entries.length,'Duplicate evidence request');
export type EvidenceRequests=z.infer<typeof evidenceRequestsSchema>;
export const evidenceRequestInputSchema=z.object({operation:z.enum(['request','remove']),savedId:id,expectedRevision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-2),selection:scope,topic}).strict();
export type EvidenceRequestInput=z.infer<typeof evidenceRequestInputSchema>;
export function parseStoredEvidenceRequests(value:unknown):EvidenceRequests|null{
 if(value===undefined)return {revision:0,entries:[]};const parsed=evidenceRequestsSchema.safeParse(value);return parsed.success?parsed.data:null;
}
export function nextEvidenceRequests(current:EvidenceRequests,input:EvidenceRequestInput,programmeName:string|null):EvidenceRequests|null{
 if(current.revision!==input.expectedRevision)return null;
 const key=evidenceRequestKey({...input.selection,topic:input.topic});
 const existing=current.entries.find(entry=>evidenceRequestKey(entry)===key);
 if(input.operation==='remove')return existing?{revision:current.revision+1,entries:current.entries.filter(entry=>entry!==existing)}:null;
 if(existing)return current; // exact duplicate is idempotent, not another request.
 if(current.entries.length>=MAX_EVIDENCE_REQUESTS)return null;
 const selection=input.selection;
 const entry=selection.scope==='college'?{scope:'college' as const,programmeId:null,programmeName:null,topic:input.topic}:{scope:'programme' as const,programmeId:selection.programmeId.toLowerCase(),programmeName,topic:input.topic};
 const parsed=evidenceRequestsSchema.safeParse({revision:current.revision+1,entries:[...current.entries,entry]});return parsed.success?parsed.data:null;
}
export function evidenceCollegeSlug(value:unknown):string|null{return typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,159}$/.test(value)?value:null;}
