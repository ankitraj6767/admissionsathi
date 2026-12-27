import 'server-only';
import {createHash} from 'node:crypto';
import report from '../../../data/verified/ugc-additional-eight-source-readiness-r80.json';
import {safeCatalogueEvidenceUrl} from '@/lib/catalogue-quality';

export const UGC_ADDITIONAL_EIGHT_ROUTE='/admin/catalogue-quality/ugc-intake/additional-source-review';
const pin='36121182417e0214965a86eda6efc747851fa5c91cd37c719cb3ce7ef223e1c3';
/** The source-only summary is derived from the fixed already-reviewed report.
 * No model import, live snapshot, candidate selector, or database identifiers. */
export function getUgcAdditionalEightSummary(input:unknown=report){
 try{
  if(createHash('sha256').update(JSON.stringify(input,null,2)+'\n').digest('hex')!==pin)return null;
  if(report.mode!=='FIXED_EIGHT_SOURCE_ONLY_COLLEGE_READINESS_NOT_IMPORT'||report.candidates.length!==8||report.completeCanonicalDrafts!==0||report.liveComparisonIncluded||!report.noImportOrPublication)return null;
  const rows=report.candidates.map(c=>{
   const website=safeCatalogueEvidenceUrl(c.officialWebsite),location=safeCatalogueEvidenceUrl(c.issuerLocationEvidenceUrl),type=safeCatalogueEvidenceUrl(c.issuerTypeEvidenceUrl),registry=safeCatalogueEvidenceUrl(c.registryTableUrl);
   if(!website||!location||!type||!registry||c.offlineShapeMissingPaths.join(',')!=='city,state')throw Error('Source evidence unavailable');
   return {sourceId:c.sourceId,registryName:c.registryName,issuerName:c.issuerReviewedName,city:c.postalCity,state:c.state,pin:c.listedPostalPin,registryType:c.registryType,ownershipMapping:c.ownershipSourceMapping,website,location,type,registry,evidenceNote:c.issuerEvidenceSummary};
  });
  return {reviewedOn:report.reviewedOn,registrySnapshot:report.registrySnapshot,sourceRegistryCount:report.sourceRegistryCounts.colleges+report.sourceRegistryCounts.universities,sourceCandidates:report.sourceOnlyCandidateCount,completeOfflineShapes:report.completeCanonicalDrafts,rows,withheld:report.withheldFromPriorShortlists.map(c=>({sourceId:c.sourceId,reason:c.reason}))};
 }catch{return null;}
}
