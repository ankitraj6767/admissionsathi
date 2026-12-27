import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {compareUgcCollegePilotReadiness,getUgcCollegePilotRows,UGC_COLLEGE_PILOT_LIMITS,type PilotDocuments,type PilotProjection} from '@/lib/admin/ugc-college-pilot-readiness';
const rows=getUgcCollegePilotRows()!;
const id=(n:number)=>n.toString(16).padStart(24,'0');
function docs(){
 const states:Record<string,string>={};
 const cities:PilotProjection[]=[];
 for(const r of rows){states[r.state]??=id(Object.keys(states).length+1);if(!cities.some(c=>c.name===r.city&&c.state===states[r.state]))cities.push({_id:id(100+cities.length),name:r.city,state:states[r.state],stateName:r.state,status:'active'});}
 return {colleges:[],rankings:[],states:Object.entries(states).map(([name,_id])=>({_id,name,status:'active'})),cities} as Record<keyof PilotDocuments,PilotProjection[]>;
}
const canonical=(overrides:Record<string,unknown>={})=>({_id:id(500),name:'Protected older university',shortName:'',slug:'protected-older',aliases:[],slugHistory:[],website:'',markerMatches:Array(13).fill(false),cityName:'Old town',stateName:'Old state',status:'archived',isDeleted:true,...overrides});
describe('fixed UGC pilot readiness',()=>{
 it('source scope exactly thirteen genuine public descriptors only',()=>{
  expect(rows).toHaveLength(13);
  expect(rows.every(r=>r.sourceId.startsWith('ugc-university-')&&r.website.startsWith('https://'))).toBe(true);
  expect(new Set(rows.map(r=>r.sourceId)).size).toBe(13);
  expect(rows.some(r=>r.sourceId==='ugc-university-824')).toBe(false);
  expect(Object.keys(rows[0]!)).not.toContain('_id');
 });
 it('empty catalogue plus unique exact active synthetic geography is neutral, no clearance or internal ID',()=>{
  const d=docs(),result=compareUgcCollegePilotReadiness(d);
  expect(result).toMatchObject({available:true,blocked:0,noCheckedCollision:13});
  expect(JSON.stringify(result)).not.toContain(d.states[0]!._id);
 });
 it('protects deterministic IDs, history/alias, source marker, domain and ranking across all statuses',()=>{
  const d=docs(),target=rows[0]!,expected=createHash('sha256').update('ugc-registry-v1:'+target.sourceId).digest('hex').slice(0,24);
  d.colleges.push(canonical({_id:expected,slugHistory:['adamas-university'],aliases:[target.name],website:'https://department.'+new URL(target.website).hostname,markerMatches:[true,...Array(12).fill(false)]}));
  d.rankings.push({_id:id(501),college:expected,collegeName:'Former name',status:'archived'});
  const result=compareUgcCollegePilotReadiness(d);
  expect(result).toMatchObject({available:true,blocked:1,rows:[expect.objectContaining({sourceId:target.sourceId,reasons:['expected_college_id','protected_name_alias_or_slug','protected_website_domain','protected_source_marker','protected_ranking_identity']}),...Array(12).fill(expect.any(Object))]});
  expect(JSON.stringify(result)).not.toContain(expected);expect(JSON.stringify(result)).not.toContain('Protected older university');
 });
 it('blocks missing, inactive, duplicate or denormalized geography; does not use similar names',()=>{
  const a=docs(),target=rows[0]!;
  a.states.push({_id:id(900),name:target.state.toUpperCase(),status:'inactive'});
  expect(compareUgcCollegePilotReadiness(a)).toMatchObject({available:true,rows:[expect.objectContaining({reasons:['missing_ambiguous_or_inactive_state']}),...Array(12).fill(expect.any(Object))]});
  const b=docs(),city=b.cities.find(c=>c.name===target.city&&c.stateName===target.state)!;
  b.cities.push({...city,_id:id(901),state:id(1000)});
  expect(compareUgcCollegePilotReadiness(b)).toMatchObject({available:true,rows:[expect.objectContaining({reasons:['missing_ambiguous_or_inactive_city']}),...Array(12).fill(expect.any(Object))]});
  const c=docs();c.cities=c.cities.filter(x=>x.name!==target.city);
  expect(compareUgcCollegePilotReadiness(c)).toMatchObject({available:true,rows:[expect.objectContaining({reasons:['missing_ambiguous_or_inactive_city']}),...Array(12).fill(expect.any(Object))]});
 });
 it('fails closed malformed identity/rank/geography and cap, never false clear',()=>{
  const a=docs();a.colleges.push(canonical({aliases:['valid',{}]}));
  expect(compareUgcCollegePilotReadiness(a)).toEqual({available:false,reason:'unreviewable_identity'});
  const b=docs();b.rankings.push({_id:id(700),college:[id(900)],collegeName:'Malformed',status:'active'});
  expect(compareUgcCollegePilotReadiness(b)).toEqual({available:false,reason:'unreviewable_ranking'});
  const c=docs();c.cities[0]!.state=[c.cities[0]!.state];
  expect(compareUgcCollegePilotReadiness(c)).toEqual({available:false,reason:'unreviewable_geography'});
  const d=docs();d.colleges=Array(UGC_COLLEGE_PILOT_LIMITS.colleges+1).fill({});
  expect(compareUgcCollegePilotReadiness(d)).toEqual({available:false,reason:'snapshot_limit'});
 });
});
