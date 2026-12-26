import {describe,it,expect} from 'vitest';
import {evidenceRequestInputSchema,nextEvidenceRequests,parseStoredEvidenceRequests,evidenceRequestKey,evidenceCollegeSlug,MAX_EVIDENCE_REQUESTS,type EvidenceRequestInput,type EvidenceRequestEntry} from '@/lib/evidence-requests';
const savedId='a'.repeat(24),programmeId='b'.repeat(24);
const input={operation:'request',savedId,expectedRevision:0,selection:{scope:'college',programmeId:null},topic:'fees'} as const;
describe('structured evidence review requests',()=>{
 it('allows only exact typed scopes and topics with no free text, user or contact fields',()=>{
  expect(evidenceRequestInputSchema.safeParse(input).success).toBe(true);
  for(const value of [{...input,message:'private'},{...input,userId:'foreign'},{...input,topic:'other'},{...input,selection:{scope:'college',programmeId,phone:'forged'}},{...input,selection:{scope:'programme',programmeId,sourceUrl:'https://example.com'}},{...input,selection:{scope:'programme',programmeId:'wrong'}}])expect(evidenceRequestInputSchema.safeParse(value).success).toBe(false);
  expect(evidenceCollegeSlug('reviewed-college')).toBe('reviewed-college');expect(evidenceCollegeSlug(['reviewed-college'])).toBeNull();expect(evidenceCollegeSlug('../admin')).toBeNull();
 });
 it('deduplicates exact scope+topic and stores only server-derived public programme label',()=>{
   const current=parseStoredEvidenceRequests(undefined)!;
   const first=nextEvidenceRequests(current,input,null)!;expect(first).toEqual({revision:1,entries:[{scope:'college',topic:'fees',programmeId:null,programmeName:null}]});
   expect(nextEvidenceRequests(first,{...input,expectedRevision:1},null)).toBe(first);
   expect(nextEvidenceRequests(first,input,null)).toBeNull();
   const next=nextEvidenceRequests(first,{...input,expectedRevision:1,selection:{scope:'programme',programmeId}},'Reviewed programme')!;
   expect(next.entries).toHaveLength(2);expect(next.entries[1]).toMatchObject({programmeId,programmeName:'Reviewed programme'});
   expect(nextEvidenceRequests(first,{...input,expectedRevision:1,selection:{scope:'programme',programmeId}},null)).toBeNull();
   expect(nextEvidenceRequests(next,{...input,operation:'remove',expectedRevision:2,selection:{scope:'programme',programmeId}},null)).toEqual({revision:3,entries:first.entries});
 });
 it('hard bounds requests, rejects corrupt duplicates and accepts only unique types per public scope',()=>{
   const entries:EvidenceRequestEntry[]=Array.from({length:MAX_EVIDENCE_REQUESTS},(_,index)=>({scope:'programme',programmeId:index.toString(16).repeat(24),programmeName:'Reviewed programme',topic:'fees'}));
   const state={revision:1,entries};expect(parseStoredEvidenceRequests(state)).toEqual(state);
   expect(nextEvidenceRequests(state,{...input,expectedRevision:1},null)).toBeNull();
   expect(parseStoredEvidenceRequests({revision:1,entries:[entries[0],entries[0]]})).toBeNull();
   expect(parseStoredEvidenceRequests({revision:1,entries:[{...entries[0],owner:'private'}]})).toBeNull();
   const remove:EvidenceRequestInput={operation:'remove',savedId,expectedRevision:1,selection:{scope:'programme',programmeId:entries[0].programmeId!},topic:'fees'};
   expect(nextEvidenceRequests(state,remove,null)?.entries.map(evidenceRequestKey)).not.toContain(evidenceRequestKey(entries[0]));
 });
});
