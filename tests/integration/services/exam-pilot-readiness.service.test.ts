import {Types} from 'mongoose';
import {expect,it} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mongoose} from '@/db/connect';
import {Exam,ExamDate} from '@/db/models/exam.model';
import {getExamPilotReadiness} from '@/services/admin/exam-pilot-readiness.service';
import {getExamPilotReferenceIds,EXAM_PILOT_ROW_BYTES} from '@/lib/admin/exam-pilot-readiness';
const actor={roles:['exam_manager'],permissions:['exam.read','exam.manage']};
const base=()=>({_id:new Types.ObjectId(),name:'Ordinary fixture',shortName:'ORD',slug:'ordinary-fixture',status:'archived',isDeleted:true});
const hash=(v:string|Buffer)=>createHash('sha256').update(v).digest('hex');
const sorted=(v:unknown):unknown=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,sorted(x)])):v;
const digest=(v:unknown)=>hash(JSON.stringify(sorted(v)));
const norm=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
function markerFixture(){
 const bytes=readFileSync(new URL('../../../data/verified/exam-identities-cohort-1.json',import.meta.url)),m=JSON.parse(bytes.toString('utf8')),r=m.exams.find((v:{slug:string})=>v.slug==='cmat');
 const p={schemaVersion:1,sourceFamilySlug:r.slug,sourceCohort:1,sourceManifestSha256:hash(bytes),sourceRowSha256:digest(r),reviewedOn:m.reviewedOn,edition:r.examYear,issuerIdentityUrl:r.identitySource,issuerWebsite:r.officialWebsite,aliases:r.aliases,normalizedIdentityKeys:[...new Set([r.slug,r.name,r.shortName,...r.aliases].map(norm))].sort()};
 return {_id:new Types.ObjectId('aa64e9f7b1de612ba9e87588'),name:r.name,shortName:r.shortName,slug:r.slug,conductingBody:r.conductingBody,level:r.level,category:r.category,mode:r.mode,officialWebsite:r.officialWebsite,examYear:r.examYear,slugHistory:[],sourceIdentityDraft:{...p,provenanceDigest:digest(p)},status:'in_review',isDeleted:false};
}
it('reads all statuses, exact aliases/history/marker and deterministic date references without modifying documents or exposing contents',async()=>{
 const exams=mongoose.connection.db!.collection(Exam.collection.name),dates=mongoose.connection.db!.collection(ExamDate.collection.name),refs=getExamPilotReferenceIds()!;
 const first=markerFixture();
 await exams.insertMany([first,{...base(),slug:'legacy-alias',aliases:['ＣＥＥＤ']},{...base(),slug:'legacy-history',slugHistory:[{slug:'niftee',changedAt:new Date()}]},{...base(),_id:new Types.ObjectId(refs.examIds[3]),slug:'legacy-expected-id'}]);
 await dates.insertOne({_id:new Types.ObjectId(),exam:new Types.ObjectId(refs.examIds[4]),event:'Fixture only'});
 const before=await exams.find({}).sort({_id:1}).toArray(),dateBefore=await dates.find({}).toArray();
 const p=await getExamPilotReadiness(actor);
 expect(p).toMatchObject({available:true,checkedExamDocuments:4,checkedDateReferences:1,blocked:5,noCheckedCollision:8});
 if(!p.available)throw Error('Expected complete snapshot');
 expect(p.rows.find(v=>v.slug==='cmat')?.reasons).toEqual(['expected_exam_id','exact_current_identity_or_history','reviewed_source_alias']);
 expect(JSON.stringify(p)).not.toContain(String(first._id));expect(JSON.stringify(p)).not.toContain('Ordinary fixture');
 expect(await exams.find({}).sort({_id:1}).toArray()).toEqual(before);expect(await dates.find({}).toArray()).toEqual(dateBefore);
});
it('fails closed when raw legacy history, source marker or size is not reviewable',async()=>{
 const c=mongoose.connection.db!.collection(Exam.collection.name),row=base();
 await c.insertOne({...row,slugHistory:[{slug:'ceed'},'malformed']});
 expect(await getExamPilotReadiness(actor)).toEqual({available:false,reason:'unreviewable_identity'});
 await c.updateOne({_id:row._id},{$set:{slugHistory:[],sourceIdentityDraft:{unknown:'fixture-only'}}});
 expect(await getExamPilotReadiness(actor)).toEqual({available:false,reason:'unreviewable_identity'});
 await c.updateOne({_id:row._id},{$unset:{sourceIdentityDraft:1},$set:{name:'x'.repeat(EXAM_PILOT_ROW_BYTES+1)}});
 expect(await getExamPilotReadiness(actor)).toEqual({available:false,reason:'unreviewable_identity'});
 expect(await c.countDocuments({})).toBe(1);
});
it('date array matching candidate ID cannot masquerade as an exact orphan record',async()=>{
 const dates=mongoose.connection.db!.collection(ExamDate.collection.name),refs=getExamPilotReferenceIds()!;
 await dates.insertOne({_id:new Types.ObjectId(),exam:[new Types.ObjectId(refs.examIds[0])]});
 expect(await getExamPilotReadiness(actor)).toEqual({available:false,reason:'unreviewable_date'});
 expect(await dates.countDocuments({})).toBe(1);
});
