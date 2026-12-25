import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as module from '../src/lib/campus-facility-evidence.ts';
const { getCampusFacilityFallback, hasAdminFacilities }=module.default??module;
const load=p=>JSON.parse(readFileSync(new URL('../data/verified/'+p,import.meta.url),'utf8'));
const data=load('campus-facilities-evidence.json');
const imported=[...load('nirf-2025-cohort.json').institutions,...load('nirf-2025-cohort-2.json').institutions];
const kinds=['library','residence','sports','health','accessibility','support','learning'];
const profile=(r,sep=': ')=>
 ({name:r.institutionName,cityName:r.city,stateName:r.state,contact:{website:r.officialWebsite},
  status:'published',isDeleted:false,facilities:[],hostelAvailable:false,
  dataSourceNote:'Identity reviewed ('+r.sourceId+')'+sep+r.rankingSource+'. Other profile metrics not verified.'});
const host=url=>new URL(url).hostname.replace(/^www\./,'');
test('all 15 identities exactly match reviewed NIRF catalog, 52 unique scoped source items',()=>{
 assert.equal(data.institutions.length,15);assert.equal(data.institutions.flatMap(i=>i.items).length,52);
 assert.equal(new Set(data.institutions.map(i=>i.sourceId)).size,15);
 for(const r of data.institutions){
  const original=imported.find(i=>i.sourceId===r.sourceId);
  assert(original);
  assert.deepEqual([r.institutionName,r.city,r.state,r.officialWebsite,r.rankingSource],[original.name,original.city,original.state,original.website,original.rankingSource]);
  assert.equal(new Set(r.items.map(i=>i.kind+':'+i.title)).size,r.items.length);
  for(const i of r.items){
   assert(kinds.includes(i.kind));assert(i.title.trim()&&i.detail.trim());
   const u=new URL(i.sourceUrl), h=host(i.sourceUrl), base=host(r.officialWebsite);
   assert.equal(u.protocol,'https:');assert(!u.username&&!u.password&&!u.port);
   assert(h===base||h.endsWith('.'+base),i.sourceUrl);
   assert.equal(i.reviewedOn,data.reviewedOn);
   assert(i.reviewedOn<=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()));
   assert.deepEqual(Object.keys(i).sort(),['detail','kind','reviewedOn','sourceUrl','title']);
  }
 }
});
test('exact imported identity supports both historical marker delimiters',()=>{
 for(const r of data.institutions){
  for(const sep of [': ',', '])assert.deepEqual(getCampusFacilityFallback(profile(r,sep)),r);
 }
});
test('edited profile, forged note, wrong city/website and inactive record are fail closed',()=>{
 const r=data.institutions[0],p=profile(r);
 for(const invalid of [
  {...p,name:p.name+' Other'}, {...p,cityName:'Elsewhere'}, {...p,stateName:'Wrong'},
  {...p,contact:{website:p.contact.website+'new-campus'}},
  {...p,contact:{website:'https://iima.ac.in.evil.example/'}},
  {...p,contact:{website:'http://www.iima.ac.in/'}},
  {...p,dataSourceNote:'('+r.sourceId+'): '+r.rankingSource+'.evil.example'},
  {...p,dataSourceNote:'('+r.sourceId+') '+r.rankingSource},
  {...p,dataSourceNote:p.dataSourceNote+' Demo data'},
  {...p,status:'draft'}, {...p,isDeleted:true}, {...p,isDeleted:undefined},
 ])assert.equal(getCampusFacilityFallback(invalid),null);
});
test('admin facilities take precedence, hostel positive or fees incl zero suppress residence fallback',()=>{
 const r=data.institutions[0],p=profile(r);
 assert(hasAdminFacilities({...p,facilities:['Custom lab']}));
 assert.equal(getCampusFacilityFallback({...p,facilities:['Custom lab']}),null);
 assert.deepEqual(getCampusFacilityFallback({...p,facilities:[' ']}),r);
 for(const edited of [{...p,hostelAvailable:true},{...p,hostelFeeRange:{min:0}},{...p,hostelFeeRange:{max:10}}]){
  const before=structuredClone(edited),got=getCampusFacilityFallback(edited);
  assert(got?.items.length);assert(!got.items.some(i=>i.kind==='residence'));assert.deepEqual(edited,before);
 }
 // The default false field must not assert a verified negative or mutate the profile.
 assert(getCampusFacilityFallback(p).items.some(i=>i.kind==='residence'));
 assert.equal(p.hostelAvailable,false);
});
