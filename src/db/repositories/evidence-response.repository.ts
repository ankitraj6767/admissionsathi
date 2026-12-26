import 'server-only';
import {Types} from 'mongoose';
import {EvidenceResponse,type EvidenceResponseDoc} from '@/db/models/evidence-response.model';
import {College} from '@/db/models/college.model';
import {PUBLIC_COLLEGE_FILTER} from '@/config/demo-catalog';
import {connectToDatabase} from '@/db/connect';
import {matchReviewedProgrammeInstitution} from '@/lib/programme-reference-fallback';
import {listProgrammeComparisonRecords} from '@/db/repositories/programme-comparison.repository';
import {comparisonProgrammeRecord} from '@/services/programme-comparison.service';
import {withHealthyReads} from '@/lib/db-read-context';
import {evidenceResponseScope,publicEvidenceResponse,safeEvidenceResponseContent,type EvidenceResponseScope} from '@/lib/evidence-response-scope';
import {MAX_OWNER_RESPONSE_KEYS,type EvidenceResponseSelection,type EvidenceResponseInput,type EvidenceResponseEditorView} from '@/lib/evidence-responses';

export async function resolveResponseScope(selection:EvidenceResponseSelection):Promise<EvidenceResponseScope|null>{
 await connectToDatabase();
 const college=await College.findOne({slug:selection.collegeSlug,...PUBLIC_COLLEGE_FILTER,isDeleted:{$ne:true}}).select('_id name slug cityName stateName ownership status isDeleted contact.website dataSourceNote').maxTimeMS(4000).lean().exec();
 if(!college||college.slug!==selection.collegeSlug)return null;
 const identity=matchReviewedProgrammeInstitution(college);
 if(!identity)return null;
 const programmeId=selection.programmeId;
 if(!programmeId)return evidenceResponseScope(String(college._id),college.slug,identity,selection.topic);
 const rows=await withHealthyReads(()=>listProgrammeComparisonRecords([programmeId]));
 if(rows.length!==1||String(rows[0].college)!==String(college._id))return null;
 const exact=comparisonProgrammeRecord(rows[0]);
 return exact?evidenceResponseScope(String(college._id),college.slug,identity,selection.topic,{id:exact.id,name:exact.programme,sourceUrl:exact.programmeSource}):null;
}
const filter=(scope:EvidenceResponseScope)=>({_id:scope.id,college:new Types.ObjectId(scope.collegeId),programme:scope.programmeId?new Types.ObjectId(scope.programmeId):null,topic:scope.topic});
type ResponseRow=Pick<EvidenceResponseDoc,'_id'|'college'|'programme'|'topic'|'revision'|'draft'|'published'>;
function exactRow(row:ResponseRow,scope:EvidenceResponseScope){return row._id===scope.id&&row.college instanceof Types.ObjectId&&String(row.college)===scope.collegeId&&(scope.programmeId?row.programme instanceof Types.ObjectId&&String(row.programme)===scope.programmeId:row.programme===null)&&row.topic===scope.topic;}
function editorView(row:ResponseRow,scope:EvidenceResponseScope):EvidenceResponseEditorView{return {revision:row.revision,draft:publicEvidenceResponse(row.draft,scope),published:publicEvidenceResponse(row.published,scope)};}
export async function readResponseEditor(scope:EvidenceResponseScope):Promise<EvidenceResponseEditorView|null>{
 await connectToDatabase();
 const row=await EvidenceResponse.findOne(filter(scope)).select('_id college programme topic revision +draft published').maxTimeMS(4000).lean<ResponseRow>().exec();
 return !row?{revision:0,draft:null,published:null}:exactRow(row,scope)&&Number.isSafeInteger(row.revision)&&row.revision>=0?editorView(row,scope):null;
}
export async function updateEvidenceResponse(scope:EvidenceResponseScope,input:EvidenceResponseInput):Promise<EvidenceResponseEditorView|null>{
 await connectToDatabase();
 const identity=filter(scope);
 const row=await EvidenceResponse.findOne(identity).select('_id college programme topic revision +draft published').maxTimeMS(4000).lean<ResponseRow>().exec();
 if(row&&(!exactRow(row,scope)||row.revision!==input.expectedRevision)||!row&&input.expectedRevision!==0)return null;
 if(input.operation==='stage'){
   const draft=safeEvidenceResponseContent(input.response,scope);if(!draft)return null;
   if(!row){
     // Deterministic native _id uniqueness: concurrent first writes cannot create a duplicate scope.
     try{await EvidenceResponse.create({...identity,revision:1,draft});}
     catch(error){if(error&&typeof error==='object'&&'code' in error&&error.code===11000)return null;throw error;}
     return {revision:1,draft:publicEvidenceResponse(draft,scope),published:null};
   }
   const result=await EvidenceResponse.updateOne({...identity,revision:row.revision},{$set:{draft},$inc:{revision:1}},{runValidators:true}).exec();
   return result.matchedCount===1?{revision:row.revision+1,draft:publicEvidenceResponse(draft,scope),published:publicEvidenceResponse(row.published,scope)}:null;
 }
 if(!row)return null;
 if(input.operation==='withdraw'){
   const result=await EvidenceResponse.updateOne({...identity,revision:row.revision},{$unset:{published:1},$inc:{revision:1}},{runValidators:true}).exec();
   return result.matchedCount===1?{revision:row.revision+1,draft:publicEvidenceResponse(row.draft,scope),published:null}:null;
 }
 const draft=publicEvidenceResponse(row.draft,scope);if(!draft)return null;
 const published=safeEvidenceResponseContent(draft,scope);if(!published)return null;
 const result=await EvidenceResponse.updateOne({...identity,revision:row.revision},{$set:{published},$inc:{revision:1}},{runValidators:true}).exec();
 return result.matchedCount===1?{revision:row.revision+1,draft,published:draft}:null;
}
/** Positive projection excludes drafts, revisions and any other admin data. */
export async function readPublishedEvidenceResponses(scopes:readonly EvidenceResponseScope[]){
 const unique=new Map(scopes.map(scope=>[scope.id,scope]));if(unique.size>MAX_OWNER_RESPONSE_KEYS)throw new Error('Response scope bound exceeded');
 if(unique.size===0)return new Map<string,NonNullable<ReturnType<typeof publicEvidenceResponse>>>();
 await connectToDatabase();
 const rows=await EvidenceResponse.find({_id:{$in:[...unique.keys()]},published:{$exists:true}}).select('_id college programme topic published').limit(unique.size).maxTimeMS(4000).lean<ResponseRow[]>().exec();
 const result=new Map<string,NonNullable<ReturnType<typeof publicEvidenceResponse>>>();
 for(const row of rows){const scope=unique.get(row._id),response=scope&&exactRow(row,scope)?publicEvidenceResponse(row.published,scope):null;if(response)result.set(row._id,response);}
 return result;
}
