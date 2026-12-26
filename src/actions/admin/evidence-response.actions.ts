'use server';
import {createHmac} from 'node:crypto';
import {getCurrentActor} from '@/lib/auth/session';
import {AuthorizationError} from '@/lib/auth/rbac';
import {env} from '@/lib/env';
import {rateLimit} from '@/lib/rate-limit';
import {fail,succeed} from '@/lib/action-helpers';
import {logger} from '@/lib/logger';
import {recordAudit} from '@/services/audit.service';
import {evidenceResponseInputSchema,type EvidenceResponseEditorView} from '@/lib/evidence-responses';
import {authorizeEvidenceResponse,mutateEvidenceResponse} from '@/services/admin/evidence-response.service';
import type {ActionResult} from '@/types/common';
export async function changeEvidenceResponseAction(raw:unknown):Promise<ActionResult<EvidenceResponseEditorView>>{
 try{
   const actor=await getCurrentActor();if(!actor)return fail('Sign in to the editorial workspace.','UNAUTHENTICATED');
   const input=evidenceResponseInputSchema.safeParse(raw);if(!input.success)return fail('Choose the exact public scope and valid source review date.','VALIDATION');
   authorizeEvidenceResponse(actor,input.data.operation);
   const identity=createHmac('sha256',env.AUTH_SECRET).update('evidence-response:'+actor.id).digest('hex');
   if(!(await rateLimit({key:'admin:evidence-response',identifier:identity,limit:30,windowSeconds:60})).success)return fail('Too many editorial actions. Try again shortly.','RATE_LIMITED');
   const changed=await mutateEvidenceResponse(actor,input.data);
   if(!changed)return fail('Current public scope, request, review source or editor revision is unavailable or changed. Reload and check the official source.','CONFLICT');
   await recordAudit({actor,action:'EvidenceResponse.'+input.data.operation,entity:'College',entityId:changed.scope.collegeId,newValues:{programmeReference:changed.scope.programmeId,topic:changed.scope.topic,revision:changed.result.revision,kind:changed.result.published?.kind??changed.result.draft?.kind??null}});
   return succeed(changed.result,input.data.operation==='stage'?'Draft staged privately. Students cannot see this draft.':input.data.operation==='publish'?'Source review response published separately from the catalogue.':'Published source review response withdrawn.');
 }catch(error){
   if(error instanceof AuthorizationError)return fail('You do not have permission for this editorial action.','FORBIDDEN');
   logger.warn('admin.evidence_response_action_failed');return fail('Could not confirm this editorial change. Reload before retrying.','INTERNAL');
 }
}
