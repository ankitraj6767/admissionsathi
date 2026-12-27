import 'server-only';
import { listProgrammeComparisonRecords, type ProgrammeComparisonJoined } from '@/db/repositories/programme-comparison.repository';
import { parseProgrammeComparisonIds } from '@/lib/programme-comparison';
import { programmeIssuerHosts, safeRecordedProgrammeSource, safeProgrammeReviewedDay } from '@/lib/programme-source-policy';
import { matchReviewedProgrammeInstitution } from '@/lib/programme-reference-fallback';
import { resolveProgrammeFeeSchedules, isReviewedProgrammeFeeEvidence } from '@/lib/programme-fee-fallback';
import type { StoredProgrammeFeeSchedule } from '@/lib/programme-fee-evidence';
import { withHealthyReads, UncacheableRead } from '@/lib/db-read-context';

export type ProgrammeComparisonRecord = {
 id:string; institution:string; collegeSlug:string; courseSlug:string; programme:string;
 level:string|null; duration:string|null; mode:string|null; programmeSource:string; admissionsSource:string|null; reviewedOn:string;
 feeSnapshot:boolean;
 schedules:{schedule:StoredProgrammeFeeSchedule; reviewed:boolean}[];
};
const clean=(value:unknown,max=220):string|null=>typeof value==='string'&&value.trim()&&value.length<=max?value.trim():null;
const slug=(value:unknown):value is string=>typeof value==='string'&&/^[a-z0-9][a-z0-9-]{0,180}$/.test(value);
/** Positive public source identity required; manually recorded unknown issuers are not presented as verified. */
export function comparisonProgrammeRecord(row:ProgrammeComparisonJoined):ProgrammeComparisonRecord|null {
 if(row.status!=='active'||row.institution?.status!=='published'||row.institution.isDeleted===true||row.publishedCourse?.status!=='published'
    ||String(row.college)!==String(row.institution._id)||String(row.course)!==String(row.publishedCourse._id)
    ||row.collegeName!==row.institution.name||row.collegeSlug!==row.institution.slug||!slug(row.collegeSlug)||!slug(row.publishedCourse.slug))return null;
 const id=String(row._id),sourceId=row.provenance?.sourceId, programme=clean(row.courseName), institution=clean(row.institution.name);
 if(!parseProgrammeComparisonIds(id)?.length||!programme||!institution||!sourceId||!Object.hasOwn(programmeIssuerHosts,sourceId))return null;
 const programmeSource=safeRecordedProgrammeSource(row.provenance?.programmeSourceUrl,sourceId);
 const admissionsSource=safeRecordedProgrammeSource(row.provenance?.admissionsUrl,sourceId,'admissions');
 const reviewedOn=safeProgrammeReviewedDay(row.provenance?.retrievedOn);
 if(!programmeSource||!reviewedOn)return null;
 const identity=matchReviewedProgrammeInstitution(row.institution);
 const exact=identity?.programmes.filter(p=>p.programmeName===row.courseName&&p.programmeSourceUrl===row.provenance?.programmeSourceUrl&&p.admissionsUrl===row.provenance?.admissionsUrl&&p.retrievedOn===reviewedOn);
 if(identity?.sourceId!==sourceId||exact?.length!==1)return null;
 const duration=clean(row.durationLabel)|| (Number.isInteger(row.durationMonths)&&row.durationMonths!>0&&row.durationMonths!<=120?`${row.durationMonths} months (recorded)`:null);
 const feeEvidence=resolveProgrammeFeeSchedules(row.institution,row);
 return {id,institution,collegeSlug:row.collegeSlug,courseSlug:row.publishedCourse.slug,programme,
   level:clean(row.level),duration,mode:clean(row.studyMode),programmeSource,admissionsSource,reviewedOn,
   feeSnapshot:feeEvidence.snapshot, schedules:feeEvidence.schedules.map(schedule=>({schedule,reviewed:isReviewedProgrammeFeeEvidence(schedule)}))};
}
export async function buildProgrammeComparison(ids:readonly string[]){
 const parsed=parseProgrammeComparisonIds(ids.join(','));
 if(!parsed?.length)return {records:[] as ProgrammeComparisonRecord[],missing:0,unavailable:false};
 try {
   const rows=await withHealthyReads(()=>listProgrammeComparisonRecords(parsed));
   const candidates=rows.map(comparisonProgrammeRecord).filter((r):r is ProgrammeComparisonRecord=>Boolean(r));
   const records=parsed.flatMap(id=>{const matches=candidates.filter(row=>row.id===id);return matches.length===1?matches:[];});
   return {records,missing:parsed.length-records.length,unavailable:false};
 } catch(error) {
   if(error instanceof UncacheableRead)return {records:[] as ProgrammeComparisonRecord[],missing:0,unavailable:true};
   throw error;
 }
}
