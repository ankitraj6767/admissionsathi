import 'server-only';
import {College,Ranking} from '@/db/models/college.model';
import {State,City} from '@/db/models/geo.model';
import {connectToDatabase} from '@/db/connect';
import type {SessionActor} from '@/lib/auth/rbac';
import {assertUgcIntakePermission} from './ugc-intake-preview.service';
import {compareUgcCollegePilotReadiness,getUgcCollegePilotMarkerIds,UGC_COLLEGE_PILOT_LIMITS,UGC_COLLEGE_PILOT_ROW_BYTES,UGC_COLLEGE_PILOT_TIMEOUT_MS,type PilotProjection,type UgcCollegePilotResult} from '@/lib/admin/ugc-college-pilot-readiness';

const type=(p:string,t:string)=>({$eq:[{$type:p},t]});
const scalar=(p:string,t:string)=>({$cond:[type(p,t),p,null]});
const oid=(p:string)=>({$cond:[type(p,'objectId'),{$toString:p},null]});
const optionalStr=(p:string)=>({$cond:[type(p,'missing'),'',scalar(p,'string')]});
const strings=(p:string)=>({$cond:[type(p,'missing'),[],{$cond:[{$isArray:p},{$cond:[{$lte:[{$size:p},100]},{$map:{input:p,as:'v',in:scalar('$$v','string')}},null]},null]}]});
const slugs={$cond:[type('$slugHistory','missing'),[],{$cond:[{$isArray:'$slugHistory'},{$cond:[{$lte:[{$size:'$slugHistory'},100]},{$map:{input:'$slugHistory',as:'h',in:{$cond:[type('$$h','object'),scalar('$$h.slug','string'),null]}}},null]},null]}]};
const website={$cond:[type('$contact','missing'),'',{$cond:[type('$contact','object'),optionalStr('$contact.website'),null]}]};
function markerMatches(ids:string[]){
 const note='$dataSourceNote';
 const match=ids.map(id=>({$regexMatch:{input:note,regex:id+'(?![0-9])',options:'i'}}));
 // Only fixed public-source booleans leave MongoDB, never the note contents.
 return {$cond:[type(note,'missing'),ids.map(()=>false),{$cond:[type(note,'string'),{$cond:[{$lte:[{$strLenCP:note},400]},match,null]},null]}]};
}
function pipeline(limit:number,projection:Record<string,unknown>){return [
 {$sort:{_id:1 as const}},{$limit:limit+1},{$project:projection},{$project:{_id:0,row:{$cond:[{$lte:[{$bsonSize:'$$ROOT'},UGC_COLLEGE_PILOT_ROW_BYTES]},'$$ROOT',null]}}},
];}
type Envelope={row:PilotProjection|null};
export async function getUgcCollegePilotReadiness(actor:Pick<SessionActor,'roles'|'permissions'>):Promise<UgcCollegePilotResult>{
 assertUgcIntakePermission(actor);
 const ids=getUgcCollegePilotMarkerIds();
 if(!ids)return {available:false,reason:'source_unavailable'};
 try{
  await connectToDatabase();
  const {colleges:C,rankings:R,states:S,cities:G}=UGC_COLLEGE_PILOT_LIMITS;
  const opts={maxTimeMS:UGC_COLLEGE_PILOT_TIMEOUT_MS};
  const base={_id:oid('$_id'),name:scalar('$name','string'),status:scalar('$status','string')};
  const [colleges,rankings,states,cities]=await Promise.all([
   College.aggregate<Envelope>(pipeline(C,{...base,shortName:optionalStr('$shortName'),slug:scalar('$slug','string'),aliases:strings('$aliases'),slugHistory:slugs,cityName:scalar('$cityName','string'),stateName:scalar('$stateName','string'),isDeleted:scalar('$isDeleted','bool'),website,markerMatches:markerMatches(ids)})).option(opts).exec(),
   Ranking.aggregate<Envelope>(pipeline(R,{_id:oid('$_id'),college:oid('$college'),collegeName:scalar('$collegeName','string'),status:scalar('$status','string')})).option(opts).exec(),
   State.aggregate<Envelope>(pipeline(S,base)).option(opts).exec(),
   City.aggregate<Envelope>(pipeline(G,{...base,state:oid('$state'),stateName:scalar('$stateName','string')})).option(opts).exec(),
  ]);
  if(colleges.length>C||rankings.length>R||states.length>S||cities.length>G)return {available:false,reason:'snapshot_limit'};
  if(colleges.some(x=>!x.row))return {available:false,reason:'unreviewable_identity'};
  if(rankings.some(x=>!x.row))return {available:false,reason:'unreviewable_ranking'};
  if(states.some(x=>!x.row)||cities.some(x=>!x.row))return {available:false,reason:'unreviewable_geography'};
  return compareUgcCollegePilotReadiness({colleges:colleges.map(x=>x.row!),rankings:rankings.map(x=>x.row!),states:states.map(x=>x.row!),cities:cities.map(x=>x.row!)});
 }catch{return {available:false,reason:'read_failed'};}
}
