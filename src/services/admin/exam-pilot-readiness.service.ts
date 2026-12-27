import 'server-only';
import {Types} from 'mongoose';
import {connectToDatabase} from '@/db/connect';
import {Exam,ExamDate} from '@/db/models/exam.model';
import {AuthorizationError,can,isStaff,type SessionActor} from '@/lib/auth/rbac';
import {compareExamPilotReadiness,getExamPilotReferenceIds,EXAM_PILOT_IDENTITY_LIMIT,EXAM_PILOT_DATE_LIMIT,EXAM_PILOT_ROW_BYTES,EXAM_PILOT_MAX_TIME_MS,type ExamPilotReadinessResult,type PilotIdentityProjection} from '@/lib/admin/exam-pilot-readiness';

type Expr=Record<string,unknown>;
const type=(path:string,kind:string)=>({$eq:[{$type:path},kind]});
const scalar=(path:string,kind:string)=>({$cond:[type(path,kind),path,null]});
const numeric=(path:string)=>({$cond:[{$isNumber:path},path,null]});
function strings(path:string,limit:number,missingEmpty=false):Expr{
 const bounded={$cond:[{$isArray:path},{$cond:[{$lte:[{$size:path},limit]},{$map:{input:path,as:'v',in:scalar('$$v','string')}},null]},null]};
 return missingEmpty?{$cond:[type(path,'missing'),[],bounded]}:bounded;
}
const history={$cond:[type('$slugHistory','missing'),[],{$cond:[{$isArray:'$slugHistory'},{$cond:[{$lte:[{$size:'$slugHistory'},100]},{$map:{
 input:'$slugHistory',as:'h',in:{$cond:[type('$$h','object'),{slug:scalar('$$h.slug','string')},null]},
}},null]},null]}]};
const markerPath='$sourceIdentityDraft';
const markerFields=['schemaVersion','sourceFamilySlug','sourceCohort','sourceManifestSha256','sourceRowSha256','reviewedOn','edition','issuerIdentityUrl','issuerWebsite','aliases','normalizedIdentityKeys','provenanceDigest'];
const markerValue={
 schemaVersion:numeric(markerPath+'.schemaVersion'),sourceFamilySlug:scalar(markerPath+'.sourceFamilySlug','string'),
 sourceCohort:numeric(markerPath+'.sourceCohort'),sourceManifestSha256:scalar(markerPath+'.sourceManifestSha256','string'),
 sourceRowSha256:scalar(markerPath+'.sourceRowSha256','string'),reviewedOn:scalar(markerPath+'.reviewedOn','string'),
 edition:numeric(markerPath+'.edition'),issuerIdentityUrl:scalar(markerPath+'.issuerIdentityUrl','string'),
 issuerWebsite:scalar(markerPath+'.issuerWebsite','string'),aliases:strings(markerPath+'.aliases',15),
 normalizedIdentityKeys:strings(markerPath+'.normalizedIdentityKeys',18),provenanceDigest:scalar(markerPath+'.provenanceDigest','string'),
};
const marker={$cond:[type(markerPath,'missing'),'$$REMOVE',{$cond:[type(markerPath,'object'),{$cond:[
 {$setEquals:[{$map:{input:{$objectToArray:markerPath},as:'kv',in:'$$kv.k'}},markerFields]},markerValue,null]},null]}]};
/** Typed positive projection at the database boundary. Raw malformed objects
 * or unknown marker fields never travel to the application as arbitrary data. */
const projection={
 _id:scalar('$_id','objectId'),name:scalar('$name','string'),shortName:scalar('$shortName','string'),slug:scalar('$slug','string'),
 slugHistory:history,aliases:strings('$aliases',100,true),status:scalar('$status','string'),isDeleted:scalar('$isDeleted','bool'),
 conductingBody:scalar('$conductingBody','string'),level:scalar('$level','string'),category:scalar('$category','string'),
 mode:strings('$mode',3),officialWebsite:scalar('$officialWebsite','string'),examYear:numeric('$examYear'),sourceIdentityDraft:marker,
};
const oid=(value:unknown):string|null=>value instanceof Types.ObjectId?value.toHexString():null;
type Envelope={row:PilotIdentityProjection|null};

/** Explicit, bounded, all-status identity diagnostic only. This is a
 * nontransactional comparison, not a permission/validator/registry check
 * or an import clearance. No record IDs or raw DB values leave this seam. */
export async function getExamPilotReadiness(actor:Pick<SessionActor,'roles'|'permissions'>):Promise<ExamPilotReadinessResult>{
 if(!isStaff(actor)||!can(actor,'exam.read')||!can(actor,'exam.manage'))throw new AuthorizationError();
 const refs=getExamPilotReferenceIds();
 if(!refs)return {available:false,reason:'source_unavailable'};
 try{
  await connectToDatabase();
  const [identities,dates]=await Promise.all([
   Exam.aggregate<Envelope>([
    // Deliberately no status or isDeleted filter. _id is the stable indexed order.
    {$sort:{_id:1}},{$limit:EXAM_PILOT_IDENTITY_LIMIT+1},{$project:projection},
    {$project:{_id:0,row:{$cond:[{$lte:[{$bsonSize:'$$ROOT'},EXAM_PILOT_ROW_BYTES]},'$$ROOT',null]}}},
   ]).option({maxTimeMS:EXAM_PILOT_MAX_TIME_MS}).exec(),
   ExamDate.aggregate<{_id:unknown;exam:unknown}>([
    {$match:{$or:[{exam:{$in:refs.examIds.map(v=>new Types.ObjectId(v))}},{_id:{$in:refs.eventIds.map(v=>new Types.ObjectId(v))}}]}},
    {$limit:EXAM_PILOT_DATE_LIMIT+1},{$project:{_id:scalar('$_id','objectId'),exam:scalar('$exam','objectId')}},
   ]).option({maxTimeMS:EXAM_PILOT_MAX_TIME_MS}).exec(),
  ]);
  if(identities.length>EXAM_PILOT_IDENTITY_LIMIT||dates.length>EXAM_PILOT_DATE_LIMIT)return {available:false,reason:'snapshot_limit'};
  if(identities.some(v=>!v.row))return {available:false,reason:'unreviewable_identity'};
  return compareExamPilotReadiness(identities.map(v=>({...v.row!,_id:oid(v.row!._id)})),dates.map(v=>({_id:oid(v._id),exam:oid(v.exam)})));
 }catch{return {available:false,reason:'read_failed'};}
}
