import { describe,it,expect } from 'vitest';
import mongoose from 'mongoose';
import {College} from '@/db/models/college.model';
import {getUgcRegistrySourceRows, UGC_REGISTRY_SOURCE,safeUgcListedWebsite} from '@/lib/ugc-registry-data';
import {matchUgcRegistryProgrammeCandidate} from '@/lib/ugc-institution-programme-candidates';
import {buildUgcSourcePolicy,type UgcPriorIdentity} from '@/lib/admin/ugc-intake-policy.mjs';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=(file:string)=>JSON.parse(readFileSync('data/verified/'+file,'utf8').replace(/^\uFEFF/,''));
const files=['nirf-2025-cohort.json',...Array.from({length:4},(_,i)=>'nirf-2025-cohort-'+(i+2)+'.json'),...Array.from({length:6},(_,i)=>'official-institution-identities-'+(i+1)+'.json'),'official-nongovernment-institution-identities-1.json'];
const prior=files.flatMap(file=>(read(file) as {institutions:Omit<UgcPriorIdentity,"evidenceFile">[]}).institutions.map(r=>({...r,evidenceFile:file})));
const policy=buildUgcSourcePolicy(prior,safeUgcListedWebsite);
const source=policy.preparedUgcCandidates(getUgcRegistrySourceRows());
const slug=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,120);
describe('offline source College validation',()=>{
 it('checks exact pinned candidate projection, leaves unresolved references absent',()=>{
  expect(mongoose.connection.readyState).toBe(0);
  const fixedIds=new Set(Array.from({length:8},(_,i)=>i+1).flatMap(i=>(read('ugc-institution-programme-candidates-cohort'+i+'.json') as {institutions:{candidateId:string}[]}).institutions.map(r=>r.candidateId)));
  const rows=getUgcRegistrySourceRows().flatMap(row=>{if(!fixedIds.has(row.sourceId))return [];const c=matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn);return c?[c]:[]});
  const outputs=rows.map(c=>{
   const eligible=source.candidates.find(x=>x.row.sourceId===c.candidateId);
   const blocker=source.sourceOnly.find(x=>x.sourceId===c.candidateId)?.reason;
   const own=({State:'Government',Private:'Private','Deemed to be Universities':'Deemed'} as Record<string,string>)[c.registryInstitutionType];
   const doc=new College({_id:undefined,name:c.name,slug:slug(c.name+' '+c.city),aliases:c.aliases,stateName:c.state,cityName:c.city,ownership:own,universityType:c.registryInstitutionType,contact:{website:c.officialWebsite},studyModes:[],categories:[],courses:[],examsAccepted:[],status:'in_review',isVerified:false,dataSourceNote:'UGC source '+c.candidateId+'; '+c.registrySnapshot+'; '+c.registrySource+'; '+c.locationSource});
   const error=doc.validateSync();
   return {id:c.candidateId,name:c.name,state:c.state,city:c.city,ownership:own,slug:doc.slug,errors:Object.keys(error?.errors??{}).sort(),legacySource:eligible?'eligible':blocker,legacyCity:eligible?.city.city??null,legacyWebsite:eligible?.website??null,reviewedWebsite:c.officialWebsite,
   sourceNameExact:c.name===c.registryRawRow[1],pinStandard:/^\d{6}$/.test(c.registryRawRow[3]),programmes:c.programmes.length,sourceHash:createHash('sha256').update(JSON.stringify(c)).digest('hex')};
  });
  expect(fixedIds.size).toBe(81);
  expect(rows).toHaveLength(81);
  expect(outputs.every(x=>JSON.stringify(x.errors)===JSON.stringify(['city','state']))).toBe(true);
  expect(new Set(outputs.map(x=>x.slug)).size).toBe(81);
  expect(mongoose.connection.readyState).toBe(0);
  expect(outputs).toEqual(read('ugc-college-source-readiness-r71.json'));
  expect(outputs.filter(x=>x.legacySource==='eligible')).toHaveLength(25);
  expect(outputs.filter(x=>x.legacySource==='postal_city_or_PIN_needs_evidence')).toHaveLength(55);
  expect(outputs.filter(x=>x.legacySource==='prior_reviewed_identity_collision')).toHaveLength(1);
  expect(outputs.filter(x=>x.legacySource==='eligible'&&x.city===x.legacyCity&&x.reviewedWebsite===x.legacyWebsite&&x.sourceNameExact)).toHaveLength(13);
 });
});
