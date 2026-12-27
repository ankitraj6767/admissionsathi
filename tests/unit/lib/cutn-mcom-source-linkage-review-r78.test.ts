import {it,expect} from 'vitest';
import mongoose from 'mongoose';
import {createHash} from 'node:crypto';
import {CollegeCourse} from '@/db/models/college.model';
import {COURSE_SEEDS,CATEGORY_SEEDS} from '@/db/seeds/data/course.data';
import nirf from '../../../data/verified/nirf-2025-cohort-5.json';
import previous from '../../../data/verified/general-zero-link-programme-reference-r75.json';
import review from '../../../data/verified/cutn-mcom-source-linkage-review-r78.json';
const hash=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
it('exact reviewed CUTN M.Com source/canonical text bridge, disconnected only and no forged relation refs',()=>{
 expect(mongoose.connection.readyState).toBe(0);
 const {identity:i,canonicalCourseTextReview:c,issuerProgrammeReview:p}=review;
 const col=nirf.institutions.filter(r=>r.sourceId===i.sourceId);
 expect(col).toHaveLength(1);
 expect(col[0]).toMatchObject({name:i.name,city:i.city,state:i.state,website:i.website});
 const prior=previous.institutions.filter(x=>x.identity.sourceId===i.sourceId);
 expect(prior).toHaveLength(1);expect(prior[0]!.profileSlug).toBe(i.profileSlug);
 expect(prior[0]!.programmes.map(x=>x.title)).not.toContain(p.title);
 const seed=COURSE_SEEDS.filter(r=>r.slug===c.slug);
 expect(seed).toHaveLength(1);
 expect(seed[0]).toMatchObject({name:c.name,categorySlug:c.categorySeedSlug,level:c.level,durationMonths:c.durationMonths,durationLabel:c.durationLabel,studyModes:expect.arrayContaining([c.supportedMode])});
 expect(CATEGORY_SEEDS.filter(r=>r.slug===c.categorySeedSlug)).toEqual([expect.objectContaining({name:c.categoryName})]);
 expect(p).toMatchObject({title:'Master of Commerce (M. Com)',level:c.level,durationMonths:c.durationMonths,studyMode:c.supportedMode});
 expect(p.admissionsListing).toMatchObject({cycle:'2027-28',issuerInstitutionCode:'U-0449',literalDegree:'M.Com.',testPaperCode:'COQP08',physicalPdfPage:1,row:1});
 for(const evidence of [p.historicalCurriculum,p.admissionsListing]){
  expect(evidence.pdfSha256).toMatch(/^[a-f0-9]{64}$/);
  expect(new URL(evidence.sourceUrl).hostname).toBe('cutn.ac.in');
 }
 // Only a disconnected schema shape. Never provide fake College/Course ObjectIds.
 const partial=new CollegeCourse({_id:undefined,collegeName:i.name,collegeSlug:i.profileSlug,courseName:c.name,level:p.level,durationLabel:p.durationLabel,durationMonths:p.durationMonths,studyMode:p.studyMode,provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsListing.admissionsUrl,retrievedOn:review.reviewedOn,additionalEvidenceUrls:[p.historicalCurriculum.sourceUrl,p.admissionsListing.sourceUrl]},status:'inactive',examsAccepted:[]});
 expect(Object.keys(partial.validateSync()?.errors??{}).sort()).toEqual(review.readiness.missingRequiredReferences);
 expect(partial.get('college')).toBeUndefined();expect(partial.get('course')).toBeUndefined();
 expect(review.readiness.completeCanonicalRelations).toBe(0);
 expect(hash(review)).toBe('965beba4bd082de396a1ad964cbee976f03a7005d401a317551bdafcd231ec4a');
 expect(mongoose.connection.readyState).toBe(0);
});
