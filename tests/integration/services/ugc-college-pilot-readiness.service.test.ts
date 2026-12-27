import {describe,it,expect} from 'vitest';
import mongoose,{Types} from 'mongoose';
import {College,Ranking} from '@/db/models/college.model';
import {State,City} from '@/db/models/geo.model';
import {getUgcCollegePilotReadiness} from '@/services/admin/ugc-college-pilot-readiness.service';
import {getUgcCollegePilotRows} from '@/lib/admin/ugc-college-pilot-readiness';
import type {SessionActor} from '@/lib/auth/rbac';
const rows=getUgcCollegePilotRows()!;
const actor={roles:['college_manager'],permissions:['college.read','college.create']} as Pick<SessionActor,'roles'|'permissions'>;
async function geography(){
 const states=new Map<string,Types.ObjectId>(),cities=new Set<string>();
 for(const r of rows){
  if(!states.has(r.state)){const id=new Types.ObjectId();states.set(r.state,id);await State.collection.insertOne({_id:id,name:r.state,slug:'s-'+states.size,code:'T'+states.size,status:'active'} as never);}
  const key=r.state+'|'+r.city;
  if(!cities.has(key)){cities.add(key);await City.collection.insertOne({_id:new Types.ObjectId(),name:r.city,slug:'c-'+cities.size,state:states.get(r.state),stateName:r.state,status:'active'} as never);}
 }
}
const protectedRow=()=>({_id:new Types.ObjectId(),name:'Protected former identity',shortName:'',slug:'protected-former-identity',aliases:[],slugHistory:[],cityName:'Older city',stateName:'Older state',status:'archived',isDeleted:true});
describe('actual disposable UGC pilot comparison',()=>{
 it('requires staff and both permissions',async()=>{
  await expect(getUgcCollegePilotReadiness({roles:['student'],permissions:['college.read','college.create']} as never)).rejects.toThrow();
  await expect(getUgcCollegePilotReadiness({roles:['college_manager'],permissions:['college.read']} as never)).rejects.toThrow();
 });
 it('all-status projection preserves source-marker and prior history blockers without exposing underlying fields',async()=>{
  await geography();
  const target=rows[0]!,c={...protectedRow(),slugHistory:[{slug:'adamas-university',changedAt:new Date()}],dataSourceNote:'UGC registry source '+target.sourceId+'; reviewed historical entry',contact:{website:target.website,phone:'fictional-test-only'}};
  await College.collection.insertOne(c as never);
  await Ranking.collection.insertOne({_id:new Types.ObjectId(),college:c._id,collegeName:target.name,status:'archived'} as never);
  const before=await College.collection.findOne({_id:c._id});
  const result=await getUgcCollegePilotReadiness(actor);
  expect(result).toMatchObject({available:true,blocked:1,rows:[expect.objectContaining({sourceId:target.sourceId,reasons:['protected_name_alias_or_slug','protected_website_domain','protected_source_marker','protected_ranking_identity']}),...Array(12).fill(expect.any(Object))]});
  expect(JSON.stringify(result)).not.toContain(c._id.toHexString());expect(JSON.stringify(result)).not.toContain('fictional-test-only');expect(JSON.stringify(result)).not.toContain('reviewed historical entry');
  expect(await College.collection.findOne({_id:c._id})).toEqual(before);
 });
 it('healthy exact geography gives neutral 13 and malformed nested website/alias/doc data withholds all counts',async()=>{
  await geography();
  expect(await getUgcCollegePilotReadiness(actor)).toMatchObject({available:true,blocked:0,noCheckedCollision:13});
  const c={...protectedRow(),contact:{website:{unexpected:'do-not-return'}},aliases:[{private:'do-not-return'}]};
  await College.collection.insertOne(c as never);
  expect(await getUgcCollegePilotReadiness(actor)).toEqual({available:false,reason:'unreviewable_identity'});
 });
 it('fails closed on oversized projected note or malformed geographic reference',async()=>{
  await geography();
  const c={...protectedRow(),dataSourceNote:'a'.repeat(401)};
  await College.collection.insertOne(c as never);
  expect(await getUgcCollegePilotReadiness(actor)).toEqual({available:false,reason:'unreviewable_identity'});
  await College.collection.deleteOne({_id:c._id});
  await City.collection.insertOne({_id:new Types.ObjectId(),name:'Malformed',slug:'malformed-city',state:[new Types.ObjectId()],stateName:'Unknown',status:'active'} as never);
  expect(await getUgcCollegePilotReadiness(actor)).toEqual({available:false,reason:'unreviewable_geography'});
  expect(mongoose.connection.readyState).toBe(1);
 });
});
