'use server';
import { createHmac } from 'node:crypto';
import { getCurrentActor } from '@/lib/auth/session';
import { env } from '@/lib/env';
import { fail,succeed } from '@/lib/action-helpers';
import { rateLimit } from '@/lib/rate-limit';
import { logger } from '@/lib/logger';
import { applicationProgressInputSchema,type ApplicationProgress } from '@/lib/application-progress';
import { mutateOwnedApplicationProgress } from '@/db/repositories/application-progress.repository';
import type { ActionResult } from '@/types/common';

export async function saveApplicationProgressAction(input:unknown):Promise<ActionResult<ApplicationProgress>>{
 try{
  const actor=await getCurrentActor();
  if(!actor)return fail('Sign in to save private application progress.','UNAUTHENTICATED');
  const data=applicationProgressInputSchema.safeParse(input);
  if(!data.success)return fail('Use a valid status, date and exact programme selection.','VALIDATION');
  const identifier=createHmac('sha256',env.AUTH_SECRET).update('application-progress:'+actor.id).digest('hex');
  if(!(await rateLimit({key:'application-progress:mutation',identifier,limit:30,windowSeconds:60})).success)return fail('Too many changes. Try again in a minute.','RATE_LIMITED');
  const result=await mutateOwnedApplicationProgress(actor.id,data.data);
  if(!result)return fail('The progress record or programme changed, is unavailable, or is not part of this saved college. Keep your draft and reload before trying again.','CONFLICT');
  return succeed(result,data.data.operation==='save'?'Private application progress saved.':'Private programme progress removed.');
 }catch{
  logger.warn('student.application_progress_mutation_failed');
  return fail('Your change could not be confirmed. Check the latest account progress before retrying.','INTERNAL');
 }
}
