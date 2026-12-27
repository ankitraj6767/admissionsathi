import {it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import {compareUgcCollegePilotReadiness,getUgcCollegePilotRows,getUgcCollegePilotSourceHandoff} from '@/lib/admin/ugc-college-pilot-readiness';
import {getUgcRegistrySourceRecord,UGC_REGISTRY_SOURCE} from '@/lib/ugc-registry-data';
import {matchUgcRegistryProgrammeCandidate} from '@/lib/ugc-institution-programme-candidates';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
it('exact fixed source-only packet and reproducibility checksum, no canonical fields or online results',()=>{
 const json=getUgcCollegePilotSourceHandoff()!;
 const source=JSON.parse(json);
 const {sourceReviewChecksum,checksumMeaning,...payload}=source;
 expect(sourceReviewChecksum).toBe(hash(JSON.stringify(payload)));
 expect(checksumMeaning).toMatch(/not an apply token/);
 expect(Object.keys(payload)).toEqual(['schemaVersion','kind','sourceScope','offlineReportSha256','candidateCount','noImportOrPublication','onlineComparisonIncluded','unresolvedRequirements','evidence']);
 expect(payload).toMatchObject({kind:'SOURCE_EVIDENCE_REVIEW_ONLY_NOT_IMPORT',candidateCount:13,noImportOrPublication:true,onlineComparisonIncluded:false,offlineReportSha256:'747a2eaf1e04f2cf9b0a899384dae74c5e82f85bcce0bd01dc934657748ba418'});
 expect(payload.evidence).toHaveLength(13);
 expect(payload.evidence.map((e:{sourceId:string})=>e.sourceId)).toEqual(getUgcCollegePilotRows()!.map(r=>r.sourceId));
 for(const e of payload.evidence){
  const row=getUgcRegistrySourceRecord('university',e.sourceId);
  const exact=row&&matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn);
  expect(exact).not.toBeNull();
  expect(Object.keys(e)).toEqual(['sourceId','issuerName','issuerCity','issuerState','registryInstitutionType','registryListedPostalPin','issuerWebsite','issuerLocationEvidenceUrl','registryTableUrl','registrySnapshot','registryFile','registryFileSha256','reviewedSourceRowSha256','reviewedAliases']);
  expect(e).toEqual({sourceId:exact!.candidateId,issuerName:exact!.name,issuerCity:exact!.city,issuerState:exact!.state,registryInstitutionType:exact!.registryInstitutionType,registryListedPostalPin:exact!.registryRawRow[3],issuerWebsite:exact!.officialWebsite,issuerLocationEvidenceUrl:exact!.locationSource,registryTableUrl:exact!.registrySource,registrySnapshot:exact!.registrySnapshot,registryFile:exact!.registryFile,registryFileSha256:exact!.registryFileSha256,reviewedSourceRowSha256:hash(JSON.stringify(exact)),reviewedAliases:exact!.aliases});
  expect(e.registryListedPostalPin).toMatch(/^\d{6}$/);
  expect(e.registryFileSha256).toMatch(/^[a-f0-9]{64}$/);
  expect(e.issuerWebsite).toMatch(/^https:\/\//);
 }
 const result=compareUgcCollegePilotReadiness({colleges:[],rankings:[],states:[],cities:[]});
 expect(result).toMatchObject({available:true,blocked:13});
 expect(getUgcCollegePilotSourceHandoff()).toBe(json);
});
