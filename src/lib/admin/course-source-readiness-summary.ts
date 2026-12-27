import 'server-only';
import {createHash} from 'node:crypto';
import report from '../../../data/verified/course-source-readiness-r73.json';

export const COURSE_SOURCE_READINESS_ROUTE='/admin/courses/source-readiness';
const pinned='04546b837a611a53a980519ece4e7e3826803cf3e93160fbc64fdf6e092aff7d';
/** Only the fixed public offline report can produce this bounded summary.
 * No model/DB import, canonical data inference, or editable payload. */
export function getCourseSourceReadinessSummary(input:unknown=report){
 try{
  if(createHash('sha256').update(JSON.stringify(input,null,2)+'\n').digest('hex')!==pinned)return null;
  const r=report;
  return {
   shapes:r.validationCounts.totalPrintedShapes,
   technical:r.validationCounts.aicte,
   technicalSections:{...r.sourceCounts.aicte.countsBySection},
   technicalTitleStrings:r.sourceCounts.aicte.literalTitleStrings,
   technicalCrossSectionTitleCount:r.sourceCounts.aicte.repeatedAcrossSections,
   technicalCrossSectionRows:r.sourceCounts.aicte.inRepeatedSectionGroups,
   technicalPunctuationGroups:r.sourceCounts.aicte.sameSectionPunctuationCollisionGroups.length,
   allied:r.validationCounts.allied,
   alliedLevels:{...r.sourceCounts.allied.levels},
   alliedMinimumYears:{...r.sourceCounts.allied.printedMinimumYears},
   historicalSerials:r.validationCounts.historicalSerials,
   historicalEditions:r.validationCounts.historicalEditions,
   historicalRevisedSerials:r.sourceCounts.historical.explicitlyRevisedSerials,
   unsupportedPostDiploma:r.notRepresentableWithoutReviewedLevelPolicy.aictePostDiploma,
   unsupportedPostPhd:r.notRepresentableWithoutReviewedLevelPolicy.historicalPostPhd,
   completeOfflineShapes:r.canonicalCompleteRows,
   mandatoryUnresolved:[...r.mandatoryUnresolved],
  };
 }catch{return null;}
}
