import 'server-only';
import {AuthorizationError,can,isStaff,type SessionActor} from '@/lib/auth/rbac';
import {readCollegeEvidenceRequestQueue} from '@/db/repositories/evidence-request-queue.repository';
import {logger} from '@/lib/logger';
export async function getEvidenceRequestQueue(actor:Pick<SessionActor,'permissions'|'roles'>,slug:string){
 if(!isStaff(actor)||!can(actor,'college.update'))throw new AuthorizationError();
 try{const data=await readCollegeEvidenceRequestQueue(slug);return data?{status:'ready' as const,data}:{status:'not_found' as const};}
 catch{logger.warn('admin.evidence_request_queue_unavailable');return {status:'unavailable' as const};}
}
