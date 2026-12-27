import {it,expect} from 'vitest';
import mongoose from 'mongoose';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {College} from '@/db/models/college.model';
import {getUgcRegistrySourceRecord,getUgcRegistrySourceRows,UGC_REGISTRY_SOURCE,safeUgcListedWebsite} from '@/lib/ugc-registry-data';
import {getUgcIntakeSourceReview} from '@/lib/admin/ugc-intake-preview';
import {getUgcCollegePilotRows} from '@/lib/admin/ugc-college-pilot-readiness';
import previous from '../../../data/verified/ugc-additional-eight-source-readiness-r80.json';
import priorTen from '../../../data/verified/ugc-additional-ten-source-readiness-r81.json';
import report from '../../../data/verified/ugc-additional-twelve-source-readiness-r83.json';
const sha=(x:string|Buffer)=>createHash('sha256').update(x).digest('hex');
const typography=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
it('twelve independently reviewed source-only identities distinct from fixed thirteen, eight and ten, actual disconnected College validation',()=>{
 expect(mongoose.connection.readyState).toBe(0);
 expect(sha(readFileSync('data/verified/ugc-additional-twelve-source-readiness-r83.json'))).toBe('d88d7219431a12d3d8674ffe748d36a3d25c77a004282c11d18e98ad77b362d9');
 expect(report.mode).toBe('FIXED_TWELVE_SOURCE_ONLY_COLLEGE_READINESS_NOT_IMPORT');
 expect(report.sourceRegistryCounts).toEqual({colleges:1500,universities:1307});
 expect(getUgcRegistrySourceRows()).toHaveLength(2807);expect(report.registrySnapshot).toBe(UGC_REGISTRY_SOURCE.retrievedOn);
 expect(sha(readFileSync('data/verified/ugc-registry/manifest.json'))).toBe(report.registryManifestSha256);
 const ids=report.candidates.map(c=>c.sourceId);
 expect(ids).toEqual(['814','994','964','904','771','244','1290','1321','1134','394','464','1260'].map(id=>'ugc-university-'+id));
 expect(new Set(ids).size).toBe(12);expect(new Set(report.candidates.map(c=>c.slugReviewLabel)).size).toBe(12);
 expect(getUgcCollegePilotRows()).toHaveLength(13);
 const reserved=[...getUgcCollegePilotRows()!.map(r=>r.sourceId),...previous.candidates.map(c=>c.sourceId),...previous.withheldFromPriorShortlists.map(c=>c.sourceId),...priorTen.candidates.map(c=>c.sourceId),...priorTen.withheld.map(c=>c.sourceId),...['590','583','1280','888'].map(n=>'ugc-university-'+n)];
 for(const c of report.candidates){
  expect(reserved).not.toContain(c.sourceId);
  expect(getUgcRegistrySourceRecord('university',c.sourceId)).toMatchObject({name:c.registryName,state:c.state,pincode:c.listedPostalPin,universityType:c.registryType,websiteListed:c.registryListedWebsite});
  // A fixed exact reviewed punctuation variation, not a fuzzy alias.
  expect(typography(c.registryName)).toBe(typography(c.issuerReviewedName));
  const file=readFileSync('data/verified/ugc-registry/'+c.registryFile);
  expect(sha(file)).toBe(c.registryFileSha256);
  const literal=(JSON.parse(file.toString()) as string[][]).filter(r=>r[0]===c.sourceId.replace('ugc-university-',''));
  expect(literal).toHaveLength(1);expect(sha(JSON.stringify(literal[0]))).toBe(c.sourceRowSha256);
  const exact=getUgcIntakeSourceReview('university',c.sourceId);
  expect(exact?.sourceBlocker).toBeNull();
  expect(exact?.candidate).toMatchObject({ownership:c.ownershipSourceMapping,website:c.officialWebsite,city:{city:c.postalCity,state:c.state,pin:c.listedPostalPin}});
  expect(safeUgcListedWebsite(c.registryListedWebsite)).toBe(c.officialWebsite);
  const host=new URL(c.officialWebsite).hostname.replace(/^www\./,'');
  for(const url of [c.issuerLocationEvidenceUrl,c.issuerTypeEvidenceUrl,...(c.explicitKnownFormerNameEvidenceUrl?[c.explicitKnownFormerNameEvidenceUrl]:[])]){
   const u=new URL(url),domain=u.hostname.replace(/^www\./,'');expect(u.protocol).toBe('https:');expect(!u.username&&!u.password&&!u.port&&!u.search&&(domain===host||domain.endsWith('.'+host))).toBe(true);
  }
  expect(c.publicRouteObservation.paths[0]).toBe('/colleges/'+c.slugReviewLabel);
  expect(c.publicRouteObservation).toMatchObject({pathHttpStatus:404,directoryHttpStatus:200,matchingRenderedInstitutionAnchorObserved:false});
  const partial=new College({_id:undefined,name:c.issuerReviewedName,slug:c.slugReviewLabel,stateName:c.state,cityName:c.postalCity,pincode:c.listedPostalPin,ownership:c.ownershipSourceMapping,universityType:c.registryType,contact:{website:c.officialWebsite},dataSourceNote:'UGC source-only review '+c.sourceId+'; '+c.registryTableUrl+'; '+c.issuerLocationEvidenceUrl,studyModes:[],categories:[],courses:[],examsAccepted:[],status:'in_review',isVerified:false});
  expect(Object.keys(partial.validateSync()?.errors??{}).sort()).toEqual(c.offlineShapeMissingPaths);
  expect(partial.get('state')).toBeUndefined();expect(partial.get('city')).toBeUndefined();expect(partial.get('publishedAt')).toBeUndefined();
 }
 expect(report.completeCanonicalDrafts).toBe(0);expect(report.liveComparisonIncluded).toBe(false);expect(report.noImportOrPublication).toBe(true);
 expect(mongoose.connection.readyState).toBe(0);
});
