import 'server-only';
import {Types} from 'mongoose';
import {SavedItem} from '@/db/models/system.model';
import {College} from '@/db/models/college.model';
import {connectToDatabase} from '@/db/connect';
import {PUBLIC_COLLEGE_FILTER} from '@/config/demo-catalog';
import {listProgrammeComparisonRecords} from '@/db/repositories/programme-comparison.repository';
import {comparisonProgrammeRecord} from '@/services/programme-comparison.service';
import {withHealthyReads} from '@/lib/db-read-context';
import {nextEvidenceRequests,parseStoredEvidenceRequests,type EvidenceRequestInput} from '@/lib/evidence-requests';

type OwnedRow={_id:unknown;entityId:unknown;evidenceRequests?:unknown};
export async function mutateOwnedEvidenceRequests(userId:string,input:EvidenceRequestInput){
 await connectToDatabase();
 const owner={_id:input.savedId,user:userId,entityType:'college'};
 const row=await SavedItem.findOne(owner).select('_id entityId +evidenceRequests').maxTimeMS(4000).lean<OwnedRow>().exec();
 if(!row||!(row.entityId instanceof Types.ObjectId))return null;
 const current=parseStoredEvidenceRequests(row.evidenceRequests);
 if(!current||current.revision!==input.expectedRevision)return null;
 let name:string|null=null;
 if(input.operation==='request'){
   // Public college identity is always the actual saved row relation, never a client name or owner.
   const college=await College.exists({_id:row.entityId,...PUBLIC_COLLEGE_FILTER,isDeleted:{$ne:true}}).maxTimeMS(4000).exec();
   if(!college)return null;
   if(input.selection.scope==='programme'){
     const programmeId=input.selection.programmeId;
     if(!programmeId)return null;
     const rows=await withHealthyReads(()=>listProgrammeComparisonRecords([programmeId]));
     if(rows.length!==1||String(rows[0].college)!==String(row.entityId))return null;
     const exact=comparisonProgrammeRecord(rows[0]);
     if(!exact||exact.id!==programmeId.toLowerCase())return null;
     name=exact.programme;
   }
 }
 const next=nextEvidenceRequests(current,input,name);if(!next)return null;
 if(next===current)return current;
 const guard=row.evidenceRequests===undefined?{evidenceRequests:{$exists:false}}:{'evidenceRequests.revision':current.revision};
 const updated=await SavedItem.updateOne({...owner,entityId:row.entityId,...guard},{$set:{evidenceRequests:next}},{runValidators:true}).exec();
 return updated.matchedCount===1?next:null;
}
