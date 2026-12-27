import {Types} from 'mongoose';
import {describe,expect,it} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {Exam} from '@/db/models/exam.model';
import {ADMIN_RESOURCES} from '@/config/admin-resources';
import {createResourceDoc,updateResourceDoc,bulkUpdateStatus,deleteResourceDoc,restoreResourceDoc} from '@/services/admin/crud.service';
import {getExamBySlug} from '@/db/repositories/exam.repository';
import {examSourceIdentityMatchesRecord,isReviewedExamSourceIdentityDraft} from '@/lib/exam-source-identity-provenance';
const actor={id:String(new Types.ObjectId()),roles:['exam_manager'],permissions:['exam.manage','exam.read'],name:'Fixture',email:'fixture@example.invalid'};
const resource=ADMIN_RESOURCES.exams;
const hash=(x:string|Buffer)=>createHash('sha256').update(x).digest('hex');
const sorted=(v:unknown):unknown=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,sorted(x)])):v;
const digest=(v:unknown)=>hash(JSON.stringify(sorted(v)));
const norm=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
const source=readFileSync(new URL('../../../data/verified/exam-identities-cohort-1.json',import.meta.url));
const manifest=JSON.parse(source.toString('utf8'));
const r=manifest.exams.find((x:{slug:string})=>x.slug==='cmat');
const proof={schemaVersion:1,sourceFamilySlug:r.slug,sourceCohort:1,sourceManifestSha256:hash(source),sourceRowSha256:digest(r),reviewedOn:manifest.reviewedOn,edition:r.examYear,issuerIdentityUrl:r.identitySource,issuerWebsite:r.officialWebsite,aliases:r.aliases,normalizedIdentityKeys:[...new Set([r.slug,r.name,r.shortName,...r.aliases].map(norm))].sort()};
const marker={...proof,provenanceDigest:digest(proof)};
const exact={_id:'aa64e9f7b1de612ba9e87588',name:r.name,shortName:r.shortName,slug:r.slug,conductingBody:r.conductingBody,level:r.level,category:r.category,mode:r.mode,officialWebsite:r.officialWebsite,examYear:r.examYear,status:'in_review',slugHistory:[],sourceIdentityDraft:marker};
const legacy={name:'Ordinary fixture',shortName:'ORD',slug:'ordinary-fixture',conductingBody:'Fixture issuer',level:'National',category:'Engineering',mode:[],officialWebsite:'https://example.invalid/',examYear:2027,status:'in_review'};
describe('exact reviewed pilot provenance — disposable Mongo only',()=>{
 it('optional schema preserves all legacy docs; exact new review-only marker validates and fabricated/mismatched/public marker fails',async()=>{
  const ordinary=await Exam.create(legacy);expect(ordinary.sourceIdentityDraft).toBeUndefined();
  expect(isReviewedExamSourceIdentityDraft(marker)).toBe(true);
  expect(examSourceIdentityMatchesRecord(marker,exact)).toBe(true);
  const d=await Exam.create(exact);expect(d.sourceIdentityDraft).toEqual(marker);expect(d.status).toBe('in_review');
  expect(await getExamBySlug(exact.slug)).toBeNull();
  for(const change of [{sourceIdentityDraft:{...marker,aliases:['invented']}},{sourceIdentityDraft:null},{name:'Wrong'},{_id:String(new Types.ObjectId())},{status:'published'},{status:'scheduled'},{publishedAt:new Date()}]){
   expect(new Exam({...exact,...change}).validateSync()).toBeTruthy();
  }
  await updateResourceDoc(resource,String(ordinary._id),{status:'published'},actor);
  expect((await Exam.findById(ordinary._id).lean())?.status).toBe('published');
 });
 it('rejects marker injection at generic service and keeps exact immutable identity on changed or unchanged metadata edits',async()=>{
  const d=await Exam.create(exact),id=String(d._id);
  for(const patch of [{sourceIdentityDraft:marker},{'sourceIdentityDraft.edition':2028},{sourceIdentityDraft:null},{name:'Changed'},{shortName:'DIFFERENT'},{slug:'changed-exam'},{category:'Law'},{level:'University'},{mode:[]},{examYear:2028},{officialWebsite:'https://example.invalid/'},{status:'published'},{status:'scheduled'}]){
   await expect(updateResourceDoc(resource,id,patch,actor)).rejects.toMatchObject({code:'CONFLICT'});
  }
  await expect(createResourceDoc(resource,{...legacy,sourceIdentityDraft:marker},actor)).rejects.toMatchObject({code:'CONFLICT'});
  await expect(updateResourceDoc(resource,id,{name:exact.name,shortName:exact.shortName,slug:exact.slug,officialWebsite:exact.officialWebsite,mode:exact.mode,overviewHtml:'<p>Reviewed editorial draft</p>'},actor)).resolves.toMatchObject({id});
  const same=await Exam.findById(id).lean();expect(same?.sourceIdentityDraft).toEqual(marker);expect(same?.slug).toBe(exact.slug);expect(same?.overviewHtml).toContain('Reviewed editorial draft');expect(same?.slugHistory).toEqual([]);
  // Mongoose path immutability is defense in depth; generic raw marker input is separately rejected above.
  await Exam.updateOne({_id:d._id},{$unset:{sourceIdentityDraft:1}});
  expect((await Exam.findById(id).lean())?.sourceIdentityDraft).toEqual(marker);
 });
 it('mixed bulk public transition fails before either record changes; archival/soft delete and restoration retain exact proof',async()=>{
  const [d,o]=await Exam.create([exact,legacy]);const id=String(d._id),ordinary=String(o._id);
  await expect(bulkUpdateStatus(resource,[ordinary,id],'published',actor)).rejects.toMatchObject({code:'CONFLICT'});
  expect((await Exam.findById(o._id).lean())?.status).toBe('in_review');
  expect((await Exam.findById(d._id).lean())?.status).toBe('in_review');
  await expect(bulkUpdateStatus(resource,[id],'scheduled',actor)).rejects.toMatchObject({code:'CONFLICT'});
  expect(await bulkUpdateStatus(resource,[id],'archived',actor)).toBe(1);
  await deleteResourceDoc(resource,id,actor);
  const deleted=await Exam.collection.findOne({_id:d._id});
  expect(deleted?.sourceIdentityDraft).toEqual(marker);expect(deleted?.isDeleted).toBe(true);
  await restoreResourceDoc(resource,id,actor);
  const restored=await Exam.findById(id).lean();expect(restored?.sourceIdentityDraft).toEqual(marker);expect(restored?.isDeleted).toBe(false);expect(restored?.status).toBe('archived');
 });
 it('malformed raw marker is never treated as unmarked legacy; archive is allowed but restoration and publication are refused',async()=>{
  const d=await Exam.create(exact),id=String(d._id);
  await Exam.collection.updateOne({_id:d._id},{$set:{sourceIdentityDraft:null}});
  await expect(updateResourceDoc(resource,id,{overviewHtml:'No'},actor)).rejects.toMatchObject({code:'CONFLICT'});
  await expect(bulkUpdateStatus(resource,[id],'published',actor)).rejects.toMatchObject({code:'CONFLICT'});
  await expect(bulkUpdateStatus(resource,[id],'archived',actor)).resolves.toBe(1);
  await deleteResourceDoc(resource,id,actor);
  await expect(restoreResourceDoc(resource,id,actor)).rejects.toMatchObject({code:'CONFLICT'});
  expect((await Exam.collection.findOne({_id:d._id}))?.sourceIdentityDraft).toBeNull();
 });
});
