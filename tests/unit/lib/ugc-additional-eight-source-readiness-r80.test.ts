import {it,expect} from 'vitest';
import mongoose from 'mongoose';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {College} from '@/db/models/college.model';
import {getUgcRegistrySourceRecord,getUgcRegistrySourceRows,UGC_REGISTRY_SOURCE,safeUgcListedWebsite} from '@/lib/ugc-registry-data';
import {getUgcIntakeSourceReview} from '@/lib/admin/ugc-intake-preview';
import {getUgcCollegePilotRows} from '@/lib/admin/ugc-college-pilot-readiness';
import report from '../../../data/verified/ugc-additional-eight-source-readiness-r80.json';
const sha=(x:string|Buffer)=>createHash('sha256').update(x).digest('hex');
it('eight exact source-only identities, static collision review and disconnected mandatory College fields',()=>{
 expect(mongoose.connection.readyState).toBe(0);
 expect(sha(readFileSync('data/verified/ugc-additional-eight-source-readiness-r80.json'))).toBe('36121182417e0214965a86eda6efc747851fa5c91cd37c719cb3ce7ef223e1c3');
 expect(report.mode).toBe('FIXED_EIGHT_SOURCE_ONLY_COLLEGE_READINESS_NOT_IMPORT');
 expect(report.sourceRegistryCounts).toEqual({colleges:1500,universities:1307});
 expect(getUgcRegistrySourceRows()).toHaveLength(2807);expect(report.registrySnapshot).toBe(UGC_REGISTRY_SOURCE.retrievedOn);
 expect(sha(readFileSync('data/verified/ugc-registry/manifest.json'))).toBe(report.registryManifestSha256);
 const ids=report.candidates.map(c=>c.sourceId);
 expect(ids).toEqual(['654','215','611','1121','877','699','1102','1018'].map(id=>'ugc-university-'+id));
 expect(new Set(ids).size).toBe(8);expect(new Set(report.candidates.map(c=>c.slugReviewLabel)).size).toBe(8);
 expect(getUgcCollegePilotRows()).toHaveLength(13);
 for(const c of report.candidates){
  expect(getUgcCollegePilotRows()!.map(r=>r.sourceId)).not.toContain(c.sourceId);
  const row=getUgcRegistrySourceRecord('university',c.sourceId);
  expect(row).toMatchObject({kind:'university',name:c.registryName,state:c.state,pincode:c.listedPostalPin,universityType:c.registryType,websiteListed:c.registryListedWebsite});
  expect(c.issuerReviewedName.toLowerCase()).toBe(c.registryName.toLowerCase());
  const file=readFileSync('data/verified/ugc-registry/'+c.registryFile);
  expect(sha(file)).toBe(c.registryFileSha256);
  const literal=(JSON.parse(file.toString()) as string[][]).filter(r=>r[0]===c.sourceId.replace('ugc-university-',''));
  expect(literal).toHaveLength(1);expect(sha(JSON.stringify(literal[0]))).toBe(c.sourceRowSha256);
  const exact=getUgcIntakeSourceReview('university',c.sourceId);
  expect(exact?.sourceBlocker).toBeNull();
  expect(exact?.candidate).toMatchObject({ownership:c.ownershipSourceMapping,website:c.officialWebsite,city:{city:c.postalCity,state:c.state,pin:c.listedPostalPin}});
  expect(safeUgcListedWebsite(c.registryListedWebsite)).toBe(c.officialWebsite);
  const host=new URL(c.officialWebsite).hostname.replace(/^www\./,'');
  for(const url of [c.issuerLocationEvidenceUrl,c.issuerTypeEvidenceUrl]){const h=new URL(url);const d=h.hostname.replace(/^www\./,'');expect(h.protocol).toBe('https:');expect(!h.username&&!h.password&&!h.port&&!h.search&&(d===host||d.endsWith('.'+host))).toBe(true);}
  expect(c.listedPostalPin).toMatch(/^\d{6}$/);expect(c.issuerLocationEvidenceUrl).toMatch(/^https:\/\//);expect(c.issuerTypeEvidenceUrl).toMatch(/^https:\/\//);
  // Public route observation is recorded evidence, not a live DB query or absence proof.
  expect(c.publicRouteObservation).toEqual({path:'/colleges/'+c.slugReviewLabel,httpStatus:404,exactNameDirectoryHttpStatus:200,exactRenderedInstitutionAnchorMatch:false});
  const partial=new College({_id:undefined,name:c.issuerReviewedName,slug:c.slugReviewLabel,stateName:c.state,cityName:c.postalCity,pincode:c.listedPostalPin,ownership:c.ownershipSourceMapping,universityType:c.registryType,contact:{website:c.officialWebsite},dataSourceNote:'UGC source-only review '+c.sourceId+'; '+c.registryTableUrl+'; '+c.issuerLocationEvidenceUrl,studyModes:[],categories:[],courses:[],examsAccepted:[],status:'in_review',isVerified:false});
  expect(Object.keys(partial.validateSync()?.errors??{}).sort()).toEqual(c.offlineShapeMissingPaths);
  expect(partial.get('state')).toBeUndefined();expect(partial.get('city')).toBeUndefined();
  expect(partial.get('publishedAt')).toBeUndefined();
 }
 expect(report.completeCanonicalDrafts).toBe(0);expect(report.liveComparisonIncluded).toBe(false);expect(report.noImportOrPublication).toBe(true);
 expect(mongoose.connection.readyState).toBe(0);
});
