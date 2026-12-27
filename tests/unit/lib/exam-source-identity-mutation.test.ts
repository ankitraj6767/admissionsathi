import {expect,it} from 'vitest';
import {rejectExamSourceIdentityMarkerInput,preserveOmittedExamSourceIdentityFields,examSourceIdentityGuardFields,prepareExamSourceIdentityMutation} from '@/lib/admin/exam-source-identity-mutation';
it('rejects marker injection before Zod parsing, including dotted/empty marker; unrelated models unchanged',()=>{
 for(const key of ['sourceIdentityDraft','sourceIdentityDraft.provenanceDigest','sourceIdentityDraft.aliases.0'])expect(()=>rejectExamSourceIdentityMarkerInput('Exam',{[key]:null})).toThrow();
 expect(()=>rejectExamSourceIdentityMarkerInput('Course',{sourceIdentityDraft:null})).not.toThrow();
 expect(examSourceIdentityGuardFields('Exam')).toContain('sourceIdentityDraft');expect(examSourceIdentityGuardFields('Exam')).toContain('mode');
 expect(examSourceIdentityGuardFields('Course')).toEqual([]);
});
it('omitted exact source fields cannot accidentally become default or unset through generic update parse',()=>{
 expect(preserveOmittedExamSourceIdentityFields('Exam',{overviewHtml:'note'},{mode:[],name:'default',overviewHtml:'note'})).toEqual({overviewHtml:'note'});
 expect(preserveOmittedExamSourceIdentityFields('Exam',{mode:[]},{mode:[]})).toEqual({mode:[]});
});
it('unmarked legacy Exam retains behavior; malformed null/array/source marker fails closed except archival',()=>{
 const patch={status:'published',name:'legacy'};
 expect(()=>prepareExamSourceIdentityMutation('Exam',{slug:'legacy'},patch,'update')).not.toThrow();expect(patch.name).toBe('legacy');
 for(const sourceIdentityDraft of [null,[],{},'wrong']){
  const r={sourceIdentityDraft,status:'in_review'};expect(()=>prepareExamSourceIdentityMutation('Exam',r,{status:'published'},'bulk')).toThrow();
  expect(()=>prepareExamSourceIdentityMutation('Exam',r,{},'restore')).toThrow();
  expect(()=>prepareExamSourceIdentityMutation('Exam',r,{status:'archived'},'bulk')).not.toThrow();
 }
});
