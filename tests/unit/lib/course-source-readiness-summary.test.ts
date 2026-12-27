import {describe,it,expect} from 'vitest';
import source from '../../../data/verified/course-source-readiness-r73.json';
import {getCourseSourceReadinessSummary} from '@/lib/admin/course-source-readiness-summary';
describe('fixed source-only Course readiness summary',()=>{
 it('returns exact separated counts and mandatory blockers only',()=>{
  expect(getCourseSourceReadinessSummary()).toEqual({shapes:1273,technical:1174,technicalSections:{'11.1':341,'11.2':49,'11.3':268,'11.6':516},technicalTitleStrings:858,technicalCrossSectionTitleCount:229,technicalCrossSectionRows:545,technicalPunctuationGroups:13,allied:54,alliedLevels:{'BACHELOR’S':16,'MASTER’S':38},alliedMinimumYears:{2:36,3:2,4:13,5:3},historicalSerials:40,historicalEditions:45,historicalRevisedSerials:5,unsupportedPostDiploma:49,unsupportedPostPhd:1,completeOfflineShapes:0,mandatoryUnresolved:['category','categoryName','durationLabel','durationMonths','slug']});
 });
 it('fails closed for a changed source count or shape rather than infer readiness',()=>{
  expect(getCourseSourceReadinessSummary({...source,canonicalCompleteRows:1273})).toBeNull();
  expect(getCourseSourceReadinessSummary(null)).toBeNull();
  const modified=structuredClone(source);modified.notRepresentableWithoutReviewedLevelPolicy.aictePostDiploma=0;
  expect(getCourseSourceReadinessSummary(modified)).toBeNull();
 });
 it('does not share mutable source report structures',()=>{
  const a=getCourseSourceReadinessSummary()!;a.mandatoryUnresolved.length=0;
  expect(getCourseSourceReadinessSummary()!.mandatoryUnresolved).toHaveLength(5);
 });
});
