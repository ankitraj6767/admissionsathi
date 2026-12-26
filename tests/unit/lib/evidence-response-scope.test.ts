import {describe,it,expect} from 'vitest';
import {evidenceResponseScope,publicEvidenceResponse,safeEvidenceResponseContent} from '@/lib/evidence-response-scope';
import {evidenceResponseInputSchema} from '@/lib/evidence-responses';
import type {ProgrammeReferenceInstitution} from '@/lib/programme-reference-fallback';
const identity:ProgrammeReferenceInstitution={sourceId:'IR-E-U-0456',institutionName:'Indian Institute of Technology Madras',city:'Chennai',state:'Tamil Nadu',officialWebsite:'https://www.iitm.ac.in/',rankingSource:'https://www.nirfindia.org/',programmes:[]};
const college='a'.repeat(24),programme='b'.repeat(24),now=new Date('2026-12-27T00:00:00Z');
const scope=evidenceResponseScope(college,'iit-madras',identity,'fees',{id:programme,name:'B.Tech.',sourceUrl:'https://www.iitm.ac.in/programmes'})!;
describe('reviewed evidence source scope and validation',()=>{
 it('uses exact deterministic public scope ID and changes fingerprint when scope provenance changes',()=>{
  const same=evidenceResponseScope(college,'iit-madras',identity,'fees',{id:programme,name:'B.Tech.',sourceUrl:'https://www.iitm.ac.in/programmes'})!;
  const changed=evidenceResponseScope(college,'iit-madras',identity,'fees',{id:programme,name:'B.Tech.',sourceUrl:'https://www.iitm.ac.in/other'})!;
  expect(same).toEqual(scope);expect(changed.id).toBe(scope.id);expect(changed.fingerprint).not.toBe(scope.fingerprint);
  expect(evidenceResponseScope(college,'iit-madras',identity,'cutoff')?.id).not.toBe(scope.id);
  expect(evidenceResponseScope(college,'iit-madras',{...identity,sourceId:'unreviewed'},'fees')).toBeNull();
 });
 it('accepts exact issuer institutional HTTPS source, rejects other hosts/portals, query, fragments and future date',()=>{
  const base={kind:'source_link',sourceUrl:'https://www.iitm.ac.in/fees.pdf',reviewedOn:'2026-12-26'} as const;
  const good=safeEvidenceResponseContent(base,scope,now)!;expect(good).toMatchObject({...base,sourceId:identity.sourceId,fingerprint:scope.fingerprint});
  expect(publicEvidenceResponse(good,scope,now)).toEqual(base);
  for(const sourceUrl of ['https://iitm.ac.in.evil.invalid/a','http://iitm.ac.in/a','https://josaa.nic.in/a','https://iitm.ac.in/a?student=private','https://iitm.ac.in/a#token=secret','https://user@iitm.ac.in/a','https://iitm.ac.in:9999/a','https://iitm.ac.in/account/private','https://iitm.ac.in/%6cogin'])expect(safeEvidenceResponseContent({...base,sourceUrl},scope,now)).toBeNull();
  expect(safeEvidenceResponseContent({...base,reviewedOn:'2027-01-01'},scope,now)).toBeNull();
  expect(publicEvidenceResponse({...good,fingerprint:'f'.repeat(64)},scope,now)).toBeNull();
  expect(publicEvidenceResponse({...good,internalEditorNote:'SECRET'},scope,now)).toBeNull();
 });
 it('has explicit unresolved disposition only; input rejects summary text, owner and nonmatching scope fields',()=>{
  const selection={collegeSlug:'iit-madras',programmeId:programme,topic:'fees'};
  const input={operation:'stage',selection,expectedRevision:0,response:{kind:'unresolved',sourceUrl:null,reviewedOn:'2026-12-26'}};
  expect(evidenceResponseInputSchema.safeParse(input).success).toBe(true);
  for(const invalid of [{...input,owner:'private'},{...input,response:{...input.response,answer:'invented'}},{...input,selection:{...selection,ownerId:'private'}},{...input,response:{...input.response,sourceUrl:'https://iitm.ac.in/'}}])expect(evidenceResponseInputSchema.safeParse(invalid).success).toBe(false);
  const content={kind:'unresolved',sourceUrl:null,reviewedOn:'2026-12-26'} as const;expect(publicEvidenceResponse(safeEvidenceResponseContent(content,scope,now),scope,now)).toEqual(content);
 });
});
