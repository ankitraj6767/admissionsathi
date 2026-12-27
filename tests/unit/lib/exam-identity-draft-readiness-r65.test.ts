import {expect,it} from 'vitest';
import {readFileSync} from 'node:fs';
import mongoose from 'mongoose';
import {Exam} from '@/db/models/exam.model';
import {EXAM_SEEDS} from '@/db/seeds/data/exam.data';
import review from '../../../data/verified/exam-identity-draft-readiness-r65.json';
import {verifyOfflineR65SourceInventory,planSyntheticR65Drafts,emptyOfflineExamFixture} from '../../../scripts/exam-identity-draft-readiness-r65';

const files=review.sourceManifestDigests.map(p=>readFileSync(new URL('../../../data/verified/'+p.manifest,import.meta.url)));
const source=verifyOfflineR65SourceInventory(files);
const candidate=source.rows.find(r=>r.document.slug==='cmat')!;
it('validates all 1,003 exact source identity shapes with actual disconnected Mongoose model, no DB access',()=>{
 expect(mongoose.connection.readyState).toBe(0);
 expect(source.rows).toHaveLength(1003);expect(new Set(source.rows.map(r=>r.document._id)).size).toBe(1003);
 expect(source.candidateSlugs).toHaveLength(295);expect(source.pilot13).toHaveLength(13);
 expect(source.pilot13.at(-1)).toBe('iihm-echat');
 expect(source.rows.filter(r=>r.scope==='HISTORICAL_SOURCE_ONLY_SCHEMA_TEST')).toHaveLength(708);
 const invalid:string[]=[];
 for(const row of source.rows){
  const d=new Exam(row.document);
  if(d.validateSync())invalid.push(row.document.slug);
  expect(d.status).toBe('in_review');expect(d.publishedAt).toBeUndefined();expect(d.mode).toEqual(row.document.mode);
  expect(d.relatedCourses).toHaveLength(0);expect(d.relatedCategories).toHaveLength(0);expect(d.predictorEnabled).toBe(false);
  expect(d.registrationStart).toBeUndefined();expect(d.examDateFrom).toBeUndefined();
  expect(d.get('proposedStructuredProvenance')).toBeUndefined();
 }
 expect(invalid).toEqual([]);expect(mongoose.connection.readyState).toBe(0);
});
it('pins 295 unique issuer-listed and 13 exact pilot in_review proposals, never any historical, date/fee/acceptance/published data',()=>{
 const all=planSyntheticR65Drafts(source,emptyOfflineExamFixture(),'issuerListed2027');
 const pilot=planSyntheticR65Drafts(source,emptyOfflineExamFixture(),'pilot13');
 expect(all.proposed).toHaveLength(295);expect(pilot.proposed).toHaveLength(13);expect(pilot.blocked).toHaveLength(0);
 expect(all.proposed.filter(r=>!r.document.mode.length)).toHaveLength(216);
 for(const row of all.proposed){const d=row.document;expect(d.examYear).toBe(2027);expect(d.status).toBe('in_review');expect(d.predictorEnabled).toBe(false);
  for(const key of ['frequencyPerYear','applicationFee','registrationStart','examDateFrom','acceptedInstitutions','publishedAt','totalApplicants','totalSeats','sourceIdentityProvenance'])expect(d).not.toHaveProperty(key);
  expect(row.proposedStructuredProvenance.sourceFamilySlug).toBe(d.slug);expect(row.proposedStructuredProvenance.sourceRowSha256).toMatch(/^[0-9a-f]{64}$/);expect(row.proposedStructuredProvenance.normalizedIdentityKeys.length).toBeGreaterThan(0);
  expect(row.publication).toBe('not_authorized');
 }
 expect(all.fixtureDigest).toBe('f397ca4cfb217576cd8e9a86d44a3f96783f3c82b53709c03cd8a6966d27fdd6');
 expect(all.offlineFixtureDigest).toBe('b792b91217a920d2ab359ac896aca3a5bdd07e06b090b29d456e683ab0a0a6e7');
 expect(pilot.offlineFixtureDigest).toBe('5e16863221cc1160e62f68ab86047f952bea28cfa0e21a66436b529a75706d9a');
 expect(all.requiresStructuredProvenanceAndAdminReview).toBe(true);expect(all.noDatabaseOperations).toBe(true);
 expect(planSyntheticR65Drafts(source,emptyOfflineExamFixture(),'pilot13').offlineFixtureDigest).toBe(pilot.offlineFixtureDigest);
});
it('rejects byte drift, review mutation, forged source, non-synthetic input and selected source-row mutation',()=>{
 const bad=[...files];bad[0]=Buffer.from(files[0].toString('utf8')+' ');expect(()=>verifyOfflineR65SourceInventory(bad)).toThrow();
 const m=structuredClone(review);m.candidates[0]!.proposedStatus='published';expect(()=>verifyOfflineR65SourceInventory(files,m)).toThrow();
 expect(()=>planSyntheticR65Drafts(structuredClone(source),emptyOfflineExamFixture(),'pilot13')).toThrow();
 expect(()=>planSyntheticR65Drafts(source,{...emptyOfflineExamFixture(),mode:'LIVE' as never},'pilot13')).toThrow();
 expect(Object.isFrozen(candidate.document)).toBe(true);expect(Object.isFrozen(candidate.proposedStructuredProvenance.aliases)).toBe(true);
});
it('all statuses including archived/deleted aliases, prior slug, durable normalized keys, expected IDs and orphan IDs block the entire proposal',()=>{
 const base={_id:'aaaaaaaaaaaaaaaaaaaaaaaa',name:'Other examination',shortName:'OX',slug:'other-examination',slugHistory:[],status:'archived',isDeleted:true};
 const cases=[{...base,name:candidate.document.name},{...base,slugHistory:[{slug:'cmat'}]},{...base,aliases:['ＣＭＡＴ']},{...base,storedSourceIdentityKeys:['cmat']},{...base,_id:candidate.document._id}];
 for(const row of cases){const f=emptyOfflineExamFixture();f.exams=[row];const p=planSyntheticR65Drafts(source,f,'pilot13');expect(p.proposed).toHaveLength(0);expect(p.blocked).toContainEqual({sourceSlug:'cmat',reason:'existing_id_or_exact_alias_collision'});}
 const orphan=emptyOfflineExamFixture();orphan.orphanExpectedExamIds=[candidate.document._id];const q=planSyntheticR65Drafts(source,orphan,'pilot13');expect(q.proposed).toHaveLength(0);expect(q.blocked).toContainEqual({sourceSlug:'cmat',reason:'orphan_reference_collision'});
 expect(()=>planSyntheticR65Drafts(source,{...emptyOfflineExamFixture(),exams:[{...base,slugHistory:[{slug:''}]}]},'pilot13')).toThrow();
 expect(()=>planSyntheticR65Drafts(source,{...emptyOfflineExamFixture(),exams:[base,base]},'pilot13')).toThrow();
});
it('retired DPU alias has one exact canonical owner, two source milestones preserved, no automatic live alias reassignment',()=>{
 const row=source.rows.find(r=>r.document.slug==='dpu-aie-test')!;
 expect(source.rows.some(r=>r.document.slug==='dpu-gbsrc-entrance')).toBe(false);
 expect(row.proposedStructuredProvenance.normalizedIdentityKeys).toContain('dpugbsrcentrance');
 expect(source.rows.filter(r=>r.proposedStructuredProvenance.normalizedIdentityKeys.includes('dpugbsrcentrance'))).toHaveLength(1);
 expect(row.document.examYear).toBe(2027);
 {
  const f=emptyOfflineExamFixture();f.exams=[{_id:'bbbbbbbbbbbbbbbbbbbbbbbb',name:'Archived DPU',shortName:'DPU old',slug:'dpu-gbsrc-entrance',slugHistory:[],status:'archived',isDeleted:true}];
  const p=planSyntheticR65Drafts(source,f,'issuerListed2027');expect(p.proposed).toHaveLength(0);expect(p.blocked).toContainEqual({sourceSlug:'dpu-aie-test',reason:'existing_id_or_exact_alias_collision'});
 }
});

it('the 15 repository demonstration seed identities do not overlap exact source keys; not a live database claim',()=>{
 const normalize=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
 const seedKeys=new Set(EXAM_SEEDS.flatMap(x=>[x.slug,x.name,x.shortName].map(normalize)));
 expect(EXAM_SEEDS).toHaveLength(15);
 expect(source.rows.filter(r=>r.proposedStructuredProvenance.normalizedIdentityKeys.some(k=>seedKeys.has(k))).map(r=>r.document.slug)).toEqual([]);
});
