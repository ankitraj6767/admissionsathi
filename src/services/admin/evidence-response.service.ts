import 'server-only';
import {AuthorizationError,can,isStaff,type SessionActor} from '@/lib/auth/rbac';
import {evidenceResponseSelectionSchema,type EvidenceResponseInput,type EvidenceResponseSelection} from '@/lib/evidence-responses';
import {readCollegeEvidenceRequestQueue} from '@/db/repositories/evidence-request-queue.repository';
import {readResponseEditor,resolveResponseScope,updateEvidenceResponse} from '@/db/repositories/evidence-response.repository';
export function authorizeEvidenceResponse(actor:Pick<SessionActor,'roles'|'permissions'>,operation:'stage'|'publish'|'withdraw'|'read'){
 if(!isStaff(actor)||!can(actor,'college.update')||(operation==='publish'||operation==='withdraw')&&!can(actor,'college.publish'))throw new AuthorizationError();
}
export async function getEvidenceResponseEditor(actor:Pick<SessionActor,'roles'|'permissions'>,selection:EvidenceResponseSelection){
 authorizeEvidenceResponse(actor,'read');
 const parsed=evidenceResponseSelectionSchema.safeParse(selection);if(!parsed.success)return null;
 const scope=await resolveResponseScope(parsed.data);return scope?readResponseEditor(scope):null;
}
export async function mutateEvidenceResponse(actor:Pick<SessionActor,'roles'|'permissions'>,input:EvidenceResponseInput){
 authorizeEvidenceResponse(actor,input.operation);
 const scope=await resolveResponseScope(input.selection);if(!scope)return null;
 if(input.operation!=='withdraw'){
   const queue=await readCollegeEvidenceRequestQueue(input.selection.collegeSlug);
   if(!queue?.rows.some(row=>row.programmeId===scope.programmeId&&row.topic===scope.topic))return null;
 }
 const result=await updateEvidenceResponse(scope,input);return result?{scope,result}:null;
}
