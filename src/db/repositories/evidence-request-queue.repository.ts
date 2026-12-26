import 'server-only';
import {Types,type PipelineStage} from 'mongoose';
import {SavedItem} from '@/db/models/system.model';
import {College,CollegeCourse} from '@/db/models/college.model';
import {Course} from '@/db/models/course.model';
import {connectToDatabase} from '@/db/connect';
import {PUBLIC_COLLEGE_FILTER} from '@/config/demo-catalog';
import {EVIDENCE_REQUEST_TOPICS,EVIDENCE_REQUEST_INDEX,EVIDENCE_REQUEST_PARTIAL,evidenceCollegeSlug,type EvidenceRequestTopic} from '@/lib/evidence-requests';

export const EVIDENCE_QUEUE_LIMIT=100;
export type EvidenceQueueRow={scope:'college'|'programme';programmeId:string|null;programmeName:string|null;topic:EvidenceRequestTopic;count:number};
/** Scope-only aggregation. The only per-row identifier is used inside the first
 * group to prevent duplicate counting and is removed before results leave Mongo. */
export function evidenceQueuePipeline(collegeId:Types.ObjectId,collegeName:string,collegeSlug:string):PipelineStage[]{
 return [
  {$match:{entityType:'college',entityId:collegeId,...EVIDENCE_REQUEST_PARTIAL}},
  {$project:{requests:{$cond:[{$isArray:'$evidenceRequests.entries'},{$slice:['$evidenceRequests.entries',12]},[]]}}},
  {$unwind:'$requests'},
  {$match:{'requests.topic':{$in:[...EVIDENCE_REQUEST_TOPICS]},$expr:{$and:[{$eq:[{$type:'$requests.scope'},'string']},{$eq:[{$type:'$requests.topic'},'string']},{$in:[{$type:'$requests.programmeId'},['null','string']]}]},$or:[{'requests.scope':'college','requests.programmeId':null},{'requests.scope':'programme','requests.programmeId':/^[0-9a-f]{24}$/i}]}},
  {$group:{_id:{savedRow:'$_id',scope:'$requests.scope',programmeId:'$requests.programmeId',topic:'$requests.topic'}}},
  {$group:{_id:{scope:'$_id.scope',programmeId:'$_id.programmeId',topic:'$_id.topic'},count:{$sum:1}}},
  {$set:{programmeObjectId:{$convert:{input:'$_id.programmeId',to:'objectId',onError:null,onNull:null}}}},
  {$lookup:{from:CollegeCourse.collection.name,localField:'programmeObjectId',foreignField:'_id',as:'programme',pipeline:[
    {$match:{college:collegeId,collegeName,collegeSlug,status:'active',isDeleted:{$ne:true},$expr:{$and:[{$eq:[{$type:'$college'},'objectId']},{$eq:[{$type:'$course'},'objectId']},{$eq:[{$type:'$courseName'},'string']}]}}},
    {$lookup:{from:Course.collection.name,localField:'course',foreignField:'_id',as:'publishedCourse',pipeline:[{$match:{status:'published',isDeleted:{$ne:true}}},{$project:{_id:1}}]}},
    {$match:{$expr:{$eq:[{$size:'$publishedCourse'},1]}}},{$project:{courseName:1}},
  ]}},
  {$match:{$or:[{'_id.scope':'college'},{'_id.scope':'programme','programme.0':{$exists:true}}]}},
  {$sort:{count:-1,'_id.scope':1,'_id.programmeId':1,'_id.topic':1}},
  {$limit:EVIDENCE_QUEUE_LIMIT+1},
  {$project:{_id:0,scope:'$_id.scope',programmeId:'$_id.programmeId',topic:'$_id.topic',count:1,programmeName:{$ifNull:[{$arrayElemAt:['$programme.courseName',0]},null]}}},
 ];
}
export async function readCollegeEvidenceRequestQueue(slug:string){
 if(!evidenceCollegeSlug(slug))return null;
 await connectToDatabase();
 const college=await College.findOne({slug,...PUBLIC_COLLEGE_FILTER,isDeleted:{$ne:true}}).select('_id name slug').maxTimeMS(4000).lean<{_id:Types.ObjectId;name:string;slug:string}>().exec();
 if(!college||college.slug!==slug||typeof college.name!=='string'||!college.name.trim()||college.name.length>220)return null;
 // Refuse an unindexed production collection scan. Declare index, report
 // readiness, enable via the normal reviewed explicit index deployment.
 const rows=await SavedItem.aggregate<EvidenceQueueRow>(evidenceQueuePipeline(college._id,college.name,college.slug)).hint(EVIDENCE_REQUEST_INDEX).option({maxTimeMS:5000}).exec();
 return {collegeName:college.name,slug:college.slug,rows:rows.slice(0,EVIDENCE_QUEUE_LIMIT),more:rows.length>EVIDENCE_QUEUE_LIMIT};
}
