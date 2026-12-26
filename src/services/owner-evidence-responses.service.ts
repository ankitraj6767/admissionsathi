import 'server-only';
import {matchReviewedProgrammeInstitution} from '@/lib/programme-reference-fallback';
import {evidenceResponseScope,type EvidenceResponseScope} from '@/lib/evidence-response-scope';
import {evidenceRequestKey,type EvidenceRequests} from '@/lib/evidence-requests';
import {readPublishedEvidenceResponses} from '@/db/repositories/evidence-response.repository';
import type {ReadinessLiveCollege,ReadinessSavedCollege} from '@/db/repositories/application-readiness.repository';
import type {OwnerEvidenceResponse} from '@/lib/evidence-responses';

type View={id:string;available:boolean;evidenceRequests:EvidenceRequests|null;progressOptions?:{id:string;name:string;sourceUrl:string}[]};
export async function ownerEvidenceResponses(savedRows:ReadinessSavedCollege[],colleges:Map<string,ReadinessLiveCollege>,views:View[]){
 const scopes:EvidenceResponseScope[]=[];const requested=new Map<string,{requestKey:string;scopeId:string}[]>();
 for(let index=0;index<savedRows.length;index++){
   const saved=savedRows[index],view=views[index],college=colleges.get(String(saved.entityId));
   if(!view?.available||view.id!==String(saved._id)||!view.evidenceRequests||!college||String(college._id)!==String(saved.entityId))continue;
   const identity=matchReviewedProgrammeInstitution(college);if(!identity)continue;
   for(const request of view.evidenceRequests.entries){
     const programme=request.scope==='programme'?view.progressOptions?.find(option=>option.id===request.programmeId):undefined;
     if(request.scope==='programme'&&!programme)continue;
     const scope=evidenceResponseScope(String(college._id),college.slug,identity,request.topic,programme);
     if(!scope)continue;
     scopes.push(scope);
     const entries=requested.get(view.id)??[];entries.push({requestKey:evidenceRequestKey(request),scopeId:scope.id});requested.set(view.id,entries);
   }
 }
 try{
   const responses=await readPublishedEvidenceResponses(scopes);
   const result=new Map<string,OwnerEvidenceResponse[]>();
   for(const [savedId,entries] of requested)result.set(savedId,entries.flatMap(({requestKey,scopeId})=>{const response=responses.get(scopeId);return response?[{requestKey,response}]:[];}));
   return result;
 }catch{return null;}
}
