import 'server-only';
import { Types } from 'mongoose';
import { College, CollegeCourse, type CollegeCourseDoc, type CollegeDoc } from '@/db/models/college.model';
import { Course } from '@/db/models/course.model';
import { PUBLIC_COLLEGE_FILTER } from '@/config/demo-catalog';
import { aggregateLean } from './base.repository';
import { parseProgrammeComparisonIds } from '@/lib/programme-comparison';

export type ProgrammeComparisonJoined = Pick<CollegeCourseDoc, '_id'|'college'|'collegeName'|'collegeSlug'|'course'|'courseName'|'level'|'durationLabel'|'durationMonths'|'studyMode'|'provenance'|'feeEvidence'|'status'> & {
 institution: Pick<CollegeDoc,'_id'|'name'|'slug'|'cityName'|'stateName'|'ownership'|'dataSourceNote'|'contact'|'status'|'isDeleted'>;
 publishedCourse: { _id: Types.ObjectId; slug: string; status: 'published' };
};
/** Only indexed explicit relation IDs; no copied name joins and no fallback drafts. */
export async function listProgrammeComparisonRecords(ids: readonly string[]): Promise<ProgrammeComparisonJoined[]> {
 const parsed=parseProgrammeComparisonIds(ids.join(','));
 if(!parsed?.length)return [];
 return aggregateLean<ProgrammeComparisonJoined>(CollegeCourse,[
   {$match:{_id:{$in:parsed.map(id=>new Types.ObjectId(id))},status:'active',isDeleted:{$ne:true},$expr:{$and:[{$eq:[{$type:'$college'},'objectId']},{$eq:[{$type:'$course'},'objectId']}]}}},
   {$lookup:{from:College.collection.name,localField:'college',foreignField:'_id',as:'institution',pipeline:[
     {$match:{...PUBLIC_COLLEGE_FILTER,isDeleted:{$ne:true}}},
     {$project:{name:1,slug:1,cityName:1,stateName:1,ownership:1,dataSourceNote:1,'contact.website':1,status:1,isDeleted:1}},
   ]}},
   {$unwind:'$institution'},
   {$match:{$expr:{$and:[{$eq:['$collegeName','$institution.name']},{$eq:['$collegeSlug','$institution.slug']}]}}},
   {$lookup:{from:Course.collection.name,localField:'course',foreignField:'_id',as:'publishedCourse',pipeline:[
     {$match:{status:'published',isDeleted:{$ne:true}}},{$project:{slug:1,status:1}},
   ]}},
   {$unwind:'$publishedCourse'},
   {$limit:parsed.length},
   {$project:{college:1,collegeName:1,collegeSlug:1,course:1,courseName:1,level:1,durationLabel:1,durationMonths:1,studyMode:1,status:1,
     'provenance.sourceId':1,'provenance.programmeSourceUrl':1,'provenance.admissionsUrl':1,'provenance.retrievedOn':1,feeEvidence:1,institution:1,publishedCourse:1}},
 ]);
}
