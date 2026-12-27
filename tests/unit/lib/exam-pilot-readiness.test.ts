import {expect,it} from 'vitest';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {compareExamPilotReadiness,getExamPilotSourceRows,getExamPilotReferenceIds,EXAM_PILOT_IDENTITY_LIMIT,EXAM_PILOT_DATE_LIMIT} from '@/lib/admin/exam-pilot-readiness';
const hash=(v:string|Buffer)=>createHash('sha256').update(v).digest('hex');
const sorted=(v:unknown):unknown=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,sorted(x)])):v;
const digest=(v:unknown)=>hash(JSON.stringify(sorted(v)));
const norm=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
const base={_id:'aaaaaaaaaaaaaaaaaaaaaaaa',name:'Ordinary exam',shortName:'ORD',slug:'ordinary-exam',slugHistory:[],aliases:[],status:'archived',isDeleted:true};
function marked(){
 const raw=readFileSync(new URL('../../../data/verified/exam-identities-cohort-1.json',import.meta.url)),m=JSON.parse(raw.toString('utf8')),r=m.exams.find((v:{slug:string})=>v.slug==='cmat');
 const proof={schemaVersion:1,sourceFamilySlug:r.slug,sourceCohort:1,sourceManifestSha256:hash(raw),sourceRowSha256:digest(r),reviewedOn:m.reviewedOn,edition:r.examYear,issuerIdentityUrl:r.identitySource,issuerWebsite:r.officialWebsite,aliases:r.aliases,normalizedIdentityKeys:[...new Set([r.slug,r.name,r.shortName,...r.aliases].map(norm))].sort()};
 return {...base,_id:'aa64e9f7b1de612ba9e87588',name:r.name,shortName:r.shortName,slug:r.slug,conductingBody:r.conductingBody,level:r.level,category:r.category,mode:r.mode,officialWebsite:r.officialWebsite,examYear:r.examYear,sourceIdentityDraft:{...proof,provenanceDigest:digest(proof)}};
}
it('pins exactly the 13 current source pilot, no target IDs in public source rows or semantic claims',()=>{
 const rows=getExamPilotSourceRows()!;
 expect(rows.map(r=>r.slug)).toEqual(['cmat','ceed','niftee','comedk-uget','nest','iat','aifset','nta-acc-cee','xim-xgmt','anant-adept','vignan-vsat','sathyabama-saeee','iihm-echat']);
 expect(rows.every(r=>!Object.hasOwn(r,'expectedExamId')&&r.mode.length>0)).toBe(true);
 expect(compareExamPilotReadiness([],[])).toMatchObject({available:true,blocked:0,noCheckedCollision:13});
});
it('blocks exact normalized full-width aliases, deleted history, deterministic ID and candidate dates, not similar names',()=>{
 const ids=getExamPilotReferenceIds()!;
 const e=[{...base,_id:'aaaaaaaaaaaaaaaaaaaaaaaa',aliases:['ＣＭＡＴ']},{...base,_id:'bbbbbbbbbbbbbbbbbbbbbbbb',slugHistory:[{slug:'ceed'}]},{...base,_id:ids.examIds[2]},{...base,_id:'cccccccccccccccccccccccc',name:'CMAT unrelated longer words'}];
 const d=[{_id:'dddddddddddddddddddddddd',exam:ids.examIds[3]}];
 const p=compareExamPilotReadiness(e,d);
 expect(p).toMatchObject({available:true,blocked:4,noCheckedCollision:9,checkedExamDocuments:4,checkedDateReferences:1});
 if(!p.available)throw Error('Expected complete snapshot');
 expect(p.rows.find(r=>r.slug==='cmat')?.reasons).toEqual(['exact_current_identity_or_history']);
 expect(p.rows.find(r=>r.slug==='ceed')?.reasons).toEqual(['exact_current_identity_or_history']);
 expect(p.rows.find(r=>r.slug==='niftee')?.reasons).toEqual(['expected_exam_id']);
 expect(p.rows.find(r=>r.slug==='comedk-uget')?.reasons).toEqual(['expected_exam_date_reference']);
 expect(JSON.stringify(p)).not.toContain(ids.examIds[2]!);expect(JSON.stringify(p)).not.toContain('Ordinary exam');
 const byEvent=compareExamPilotReadiness([],[{_id:ids.eventIds[0],exam:'eeeeeeeeeeeeeeeeeeeeeeee'}]);
 expect(byEvent).toMatchObject({available:true,blocked:1,noCheckedCollision:12});
});
it('exact reviewed stored marker adds protected source alias reason and never returns stored proof',()=>{
 const row=marked(),p=compareExamPilotReadiness([row],[]);
 expect(p).toMatchObject({available:true,blocked:1,noCheckedCollision:12});
 if(!p.available)throw Error('Expected complete snapshot');
 expect(p.rows.find(v=>v.slug==='cmat')?.reasons).toEqual(['expected_exam_id','exact_current_identity_or_history','reviewed_source_alias']);
 expect(JSON.stringify(p)).not.toContain(row.sourceIdentityDraft.provenanceDigest);expect(JSON.stringify(p)).not.toContain(row._id);
});
it('fails closed for malformed/null marker, aliases/history/identity, duplicate IDs or caps; no counts inferred',()=>{
 for(const row of [{...base,name:null},{...base,shortName:' '},{...base,slugHistory:[{slug:null}]},{...base,aliases:[{}]},{...base,isDeleted:null},{...base,sourceIdentityDraft:null},{...marked(),sourceIdentityDraft:{...marked().sourceIdentityDraft,edition:2028}}]){
  expect(compareExamPilotReadiness([row],[])).toEqual({available:false,reason:'unreviewable_identity'});
 }
 expect(compareExamPilotReadiness([base,base],[])).toEqual({available:false,reason:'unreviewable_identity'});
 expect(compareExamPilotReadiness([],[{_id:'aaaaaaaaaaaaaaaaaaaaaaaa',exam:null}])).toEqual({available:false,reason:'unreviewable_date'});
 expect(compareExamPilotReadiness(Array.from({length:EXAM_PILOT_IDENTITY_LIMIT+1},()=>base),[])).toEqual({available:false,reason:'snapshot_limit'});
 expect(compareExamPilotReadiness([],Array.from({length:EXAM_PILOT_DATE_LIMIT+1},()=>({_id:'aaaaaaaaaaaaaaaaaaaaaaaa',exam:'bbbbbbbbbbbbbbbbbbbbbbbb'})))).toEqual({available:false,reason:'snapshot_limit'});
});
