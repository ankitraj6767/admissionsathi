import { z } from 'zod';
export const MAX_TRACKED_PROGRAMMES=5;
export const APPLICATION_PROGRESS_STATUSES=['considering','preparing','applied','interview_counselling','decision_received','enrolled','not_proceeding'] as const;
export type ApplicationProgressStatus=(typeof APPLICATION_PROGRESS_STATUSES)[number];
export const APPLICATION_PROGRESS_LABELS:Record<ApplicationProgressStatus,string>={
 considering:'Considering',preparing:'Preparing application',applied:'Applied (self-reported)',interview_counselling:'Interview / counselling',decision_received:'Decision received (self-reported)',enrolled:'Enrolled (self-reported)',not_proceeding:'Not proceeding',
};
const id=z.string().regex(/^[0-9a-f]{24}$/i);
const day=z.union([z.literal(''),z.string().date().refine(value=>value>='1900-01-01'&&value<='2100-12-31')]);
export const applicationProgressEntrySchema=z.object({
 programmeId:id,programmeName:z.string().min(1).max(220),status:z.enum(APPLICATION_PROGRESS_STATUSES),
 submittedOn:day,followUpOn:day,
}).strict();
export const applicationProgressSchema=z.object({revision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-1),entries:z.array(applicationProgressEntrySchema).max(MAX_TRACKED_PROGRAMMES)}).strict()
 .refine(value=>new Set(value.entries.map(entry=>entry.programmeId.toLowerCase())).size===value.entries.length,'Duplicate programme');
export type ApplicationProgressEntry=z.infer<typeof applicationProgressEntrySchema>;
export type ApplicationProgress=z.infer<typeof applicationProgressSchema>;
export const applicationProgressInputSchema=z.discriminatedUnion('operation',[
 z.object({operation:z.literal('save'),savedId:id,programmeId:id,expectedRevision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-2),status:z.enum(APPLICATION_PROGRESS_STATUSES),submittedOn:day,followUpOn:day}).strict(),
 z.object({operation:z.literal('remove'),savedId:id,programmeId:id,expectedRevision:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER-2)}).strict(),
]);
export type ApplicationProgressInput=z.infer<typeof applicationProgressInputSchema>;
export function parseStoredApplicationProgress(value:unknown):ApplicationProgress|null{
 if(value===undefined)return {revision:0,entries:[]};
 const parsed=applicationProgressSchema.safeParse(value);return parsed.success?parsed.data:null;
}
/** Pure bounded transition. No status, deadline or institution decision is inferred. */
export function nextApplicationProgress(current:ApplicationProgress,input:ApplicationProgressInput,programmeName:string|null,today:string):ApplicationProgress|null{
 if(current.revision!==input.expectedRevision)return null;
 const existing=current.entries.find(e=>e.programmeId.toLowerCase()===input.programmeId.toLowerCase());
 if(input.operation==='remove'){
   if(!existing)return null;
   return {revision:current.revision+1,entries:current.entries.filter(e=>e!==existing)};
 }
 if(!programmeName||programmeName.length>220||input.submittedOn&&input.submittedOn>today||!existing&&current.entries.length>=MAX_TRACKED_PROGRAMMES)return null;
 const entry:ApplicationProgressEntry={programmeId:input.programmeId.toLowerCase(),programmeName,status:input.status,submittedOn:input.submittedOn,followUpOn:input.followUpOn};
 const result={revision:current.revision+1,entries:existing?current.entries.map(e=>e===existing?entry:e):[...current.entries,entry]};
 return applicationProgressSchema.safeParse(result).success?result:null;
}
