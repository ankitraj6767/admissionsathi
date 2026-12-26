import 'server-only';
import { SavedItem } from '@/db/models/system.model';
import { connectToDatabase } from '@/db/connect';
import { listProgrammeComparisonRecords } from '@/db/repositories/programme-comparison.repository';
import { comparisonProgrammeRecord } from '@/services/programme-comparison.service';
import { withHealthyReads } from '@/lib/db-read-context';
import { indianCalendarDay } from '@/lib/application-readiness';
import { nextApplicationProgress,parseStoredApplicationProgress,type ApplicationProgressInput } from '@/lib/application-progress';

type OwnedRow={_id:unknown;entityId:unknown;applicationProgress?:unknown};
/** Existing owner saved college row is the sole persistence boundary. Removing
 * an existing programme is allowed even if the public catalogue has changed. */
export async function mutateOwnedApplicationProgress(userId:string,input:ApplicationProgressInput,now=new Date()){
 await connectToDatabase();
 const owner={_id:input.savedId,user:userId,entityType:'college'};
 const row=await SavedItem.findOne(owner).select('_id entityId +applicationProgress').maxTimeMS(4000).lean<OwnedRow>().exec();
 if(!row)return null;
 const current=parseStoredApplicationProgress(row.applicationProgress);
 if(!current||current.revision!==input.expectedRevision)return null;
 let programmeName:string|null=null;
 if(input.operation==='save'){
  const records=await withHealthyReads(()=>listProgrammeComparisonRecords([input.programmeId]));
  if(records.length!==1||String(records[0].college)!==String(row.entityId))return null;
  const exact=comparisonProgrammeRecord(records[0]);
  if(!exact||exact.id!==input.programmeId.toLowerCase())return null;
  programmeName=exact.programme;
 }
 const next=nextApplicationProgress(current,input,programmeName,indianCalendarDay(now));
 if(!next)return null;
 const guard=row.applicationProgress===undefined?{applicationProgress:{$exists:false}}:{'applicationProgress.revision':current.revision};
 const result=await SavedItem.updateOne({...owner,entityId:row.entityId,...guard},{$set:{applicationProgress:next}},{runValidators:true}).exec();
 return result.matchedCount===1?next:null;
}
