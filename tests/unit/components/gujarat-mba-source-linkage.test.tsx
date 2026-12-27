import {renderToStaticMarkup} from 'react-dom/server';
import {describe,it,expect,vi} from 'vitest';
import mongoose from 'mongoose';
import {CollegeCourse} from '@/db/models/college.model';
import {COURSE_SEEDS,CATEGORY_SEEDS} from '@/db/seeds/data/course.data';
import {matchGujaratMbaCollege,matchGujaratMbaCourse,validateGujaratMbaSourceLinkage} from '@/lib/gujarat-mba-source-linkage';
import {GujaratMbaCollegeSourceEvidence,GujaratMbaCourseSourceEvidence} from '@/components/shared/gujarat-mba-source-linkage';
import raw from '../../../data/verified/gujarat-mba-source-linkage-review-r79.json';
import previous from '../../../data/verified/general-zero-link-programme-reference-r75.json';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
const college={_id:'000000000000000000000001',slug:raw.identity.profileSlug,name:raw.identity.name,cityName:raw.identity.city,stateName:raw.identity.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:raw.identity.website},dataSourceNote:'(IR-O-U-0136): https://www.nirfindia.org/Rankings/2025/UniversityRanking.html.'};
const course={_id:'000000000000000000000002',slug:'mba',name:'Master of Business Administration (MBA)',categoryName:'Management',level:'Postgraduate',durationMonths:24,durationLabel:'2 Years',studyModes:['Full Time','Part Time','Online'],status:'published',isDeleted:false};
describe('historical Gujarat University MBA exact reciprocal source-only panel',()=>{
 it('pins source, distinct prior specialization, exact static seed/category. No invented relation refs',()=>{
  expect(mongoose.connection.readyState).toBe(0);
  expect(validateGujaratMbaSourceLinkage(raw)).toEqual(raw);
  expect(validateGujaratMbaSourceLinkage({...raw,issuerProgrammeReview:{...raw.issuerProgrammeReview,historicalEffectiveAcademicYear:'2027-28'}})).toBeNull();
  expect(previous.institutions.filter(i=>i.identity.sourceId===raw.identity.sourceId)[0]!.programmes.map(p=>p.title)).toEqual(['MBA in Event Management']);
  expect(COURSE_SEEDS.filter(s=>s.slug===course.slug)).toEqual([expect.objectContaining({name:course.name,level:course.level,durationMonths:24,durationLabel:'2 Years',categorySlug:'management',studyModes:expect.arrayContaining(['Full Time'])})]);
  expect(CATEGORY_SEEDS.filter(s=>s.slug==='management')).toEqual([expect.objectContaining({name:'Management'})]);
  const shape=new CollegeCourse({_id:undefined,collegeName:college.name,collegeSlug:college.slug,courseName:course.name,level:course.level,durationMonths:24,durationLabel:'Two years',studyMode:'Full Time',status:'inactive',examsAccepted:[],provenance:{sourceId:'IR-O-U-0136',programmeSourceUrl:raw.issuerProgrammeReview.sourceUrl,admissionsUrl:raw.issuerProgrammeReview.issuerAdmissionsArchiveUrl,retrievedOn:raw.reviewedOn}});
  expect(Object.keys(shape.validateSync()?.errors??{}).sort()).toEqual(raw.readiness.missingRequiredReferences);
  expect(shape.get('college')).toBeUndefined();expect(shape.get('course')).toBeUndefined();expect(mongoose.connection.readyState).toBe(0);
 });
 it('strict exact published college and known zero published count',()=>{
  expect(matchGujaratMbaCollege(college,0)).toEqual(raw);
  for(const c of [{...college,isDeleted:true},{...college,status:'draft'},{...college,slug:['gujarat-university-ahmedabad']},{...college,contact:{website:['https://www.gujaratuniversity.ac.in/']}},{...college,dataSourceNote:'demo '+college.dataSourceNote},{...college,cityName:'Gandhinagar'}])expect(matchGujaratMbaCollege(c,0)).toBeNull();
  expect(matchGujaratMbaCollege(college,1)).toBeNull();expect(matchGujaratMbaCollege(college,null)).toBeNull();
 });
 it('strict course identity excludes part-time/evening or unrelated award',()=>{
  expect(matchGujaratMbaCourse(course)).toEqual(raw);
  for(const c of [{...course,isDeleted:[false]},{...course,status:'draft'},{...course,slug:'executive-mba'},{...course,name:'MBA in Event Management'},{...course,categoryName:'Commerce'},{...course,durationMonths:36},{...course,durationLabel:'3 Years'},{...course,studyModes:['Part Time']},{...course,studyModes:[['Full Time']]}])expect(matchGujaratMbaCourse(c)).toBeNull();
 });
 it('reciprocal generic guide navigation, clear historical mode distinction, no admission claim',()=>{
  const a=renderToStaticMarkup(<GujaratMbaCollegeSourceEvidence college={college} activeProgrammeCount={0}/>),b=renderToStaticMarkup(<GujaratMbaCourseSourceEvidence course={course}/>);
  expect(a).toContain('href="/courses/mba"');expect(b).toContain('href="/colleges/gujarat-university-ahmedabad/courses"');
  for(const h of [a,b]){
   for(const t of ['Historical 2021–22 source','Not a stored programme relation','three-year evening MBA','not a confirmed active college-course mapping','Official historical curriculum, page 2'])expect(h).toContain(t);
   expect(h).not.toContain('Apply now');expect(h).not.toContain('₹');expect(h).not.toContain('seats available');
  }
  expect(renderToStaticMarkup(<GujaratMbaCollegeSourceEvidence college={college} activeProgrammeCount={1}/>)).toBe('');
  expect(renderToStaticMarkup(<GujaratMbaCourseSourceEvidence course={{...course,isDeleted:true}}/>)).toBe('');
 });
});
