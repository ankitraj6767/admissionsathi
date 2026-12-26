'use server';
import {createHmac} from 'node:crypto';
import {getCurrentActor} from '@/lib/auth/session';
import {env} from '@/lib/env';
import {rateLimit} from '@/lib/rate-limit';
import {fail,succeed} from '@/lib/action-helpers';
import {logger} from '@/lib/logger';
import {evidenceRequestInputSchema,type EvidenceRequests} from '@/lib/evidence-requests';
import {mutateOwnedEvidenceRequests} from '@/db/repositories/evidence-requests.repository';
import type {ActionResult} from '@/types/common';

export async function saveEvidenceRequestAction(input:unknown):Promise<ActionResult<EvidenceRequests>>{
 try{
   const actor=await getCurrentActor();
   if(!actor)return fail('Sign in to request a public evidence review.','UNAUTHENTICATED');
   const parsed=evidenceRequestInputSchema.safeParse(input);
   if(!parsed.success)return fail('Choose a valid public scope and evidence topic.','VALIDATION');
   const identifier=createHmac('sha256',env.AUTH_SECRET).update('evidence-request:'+actor.id).digest('hex');
   if(!(await rateLimit({key:'evidence-request:mutation',identifier,limit:12,windowSeconds:60})).success)return fail('Too many evidence requests. Try again in a minute.','RATE_LIMITED');
   const result=await mutateOwnedEvidenceRequests(actor.id,parsed.data);
   if(!result)return fail('This saved college, exact programme or request changed or is unavailable. Reload your account board before retrying.','CONFLICT');
   return succeed(result,parsed.data.operation==='request'?'Your evidence review request is saved. No answer or outreach is promised.':'Your evidence request was removed.');
 }catch{
   logger.warn('student.evidence_request_failed');return fail('Your request could not be confirmed. Reload before trying again.','INTERNAL');
 }
}
