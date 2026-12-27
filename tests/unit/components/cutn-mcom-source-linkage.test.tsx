import {renderToStaticMarkup} from 'react-dom/server';
import {describe,it,expect,vi} from 'vitest';
import {matchCutnMcomCollege,matchCutnMcomCourse,validateCutnMcomSourceLinkage} from '@/lib/cutn-mcom-source-linkage';
import {CutnMcomCollegeSourceEvidence,CutnMcomCourseSourceEvidence} from '@/components/shared/cutn-mcom-source-linkage';
import raw from '../../../data/verified/cutn-mcom-source-linkage-review-r78.json';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
const college={_id:'000000000000000000000001',slug:raw.identity.profileSlug,name:raw.identity.name,cityName:raw.identity.city,stateName:raw.identity.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:raw.identity.website},dataSourceNote:'(IR-O-U-0449): https://www.nirfindia.org/Rankings/2025/UniversityRanking.html.'};
const course={_id:'000000000000000000000002',slug:'m-com',name:'Master of Commerce (M.Com)',categoryName:'Management',level:'Postgraduate',durationMonths:24,durationLabel:'2 Years',studyModes:['Full Time','Distance'],status:'published',isDeleted:false};
describe('exact reciprocal CUTN M.Com source-only panel',()=>{
 it('pins exact manifest; no changed cycle, source or complete relation claim',()=>{
  expect(validateCutnMcomSourceLinkage(raw)).toEqual(raw);
  expect(validateCutnMcomSourceLinkage({...raw,readiness:{...raw.readiness,completeCanonicalRelations:1}})).toBeNull();
 });
 it('only exact published scalar college identity and known zero published programme rows',()=>{
  expect(matchCutnMcomCollege(college,0)).toEqual(raw);
  for(const c of [{...college,status:'draft'},{...college,isDeleted:true},{...college,isDeleted:[false]},{...college,slug:['central-university-of-tamil-nadu-tiruvarur']},{...college,_id:['000000000000000000000001']},{...college,contact:[college.contact]},{...college,contact:{website:['https://cutn.ac.in/']}},{...college,dataSourceNote:'demo '+college.dataSourceNote},{...college,cityName:'Chennai'}])expect(matchCutnMcomCollege(c,0)).toBeNull();
  expect(matchCutnMcomCollege(college,1)).toBeNull();expect(matchCutnMcomCollege(college,null)).toBeNull();
 });
 it('course detail requires precise published name/slug/category/level/duration/mode',()=>{
  expect(matchCutnMcomCourse(course)).toEqual(raw);
  for(const c of [{...course,status:'draft'},{...course,isDeleted:true},{...course,slug:['m-com']},{...course,name:'M.Com'},{...course,categoryName:'Commerce'},{...course,level:'Undergraduate'},{...course,durationMonths:'24'},{...course,durationLabel:'1 Year'},{...course,studyModes:'Full Time'},{...course,studyModes:['Distance']},{...course,studyModes:[['Full Time']]}])expect(matchCutnMcomCourse(c)).toBeNull();
 });
 it('reciprocal plain source guide navigation; no programme row, fee, seat, or admission status claim',()=>{
  const a=renderToStaticMarkup(<CutnMcomCollegeSourceEvidence college={college} activeProgrammeCount={0}/>),b=renderToStaticMarkup(<CutnMcomCourseSourceEvidence course={course}/>);
  expect(a).toContain('href="/courses/m-com"');expect(b).toContain('href="/colleges/central-university-of-tamil-nadu-tiruvarur/courses"');
  for(const html of [a,b]){
   for(const text of ['Not a stored programme relation','2027 CUET PG matrix','COQP08','Historical syllabus (2022), page 2','does not independently establish 2027 study mode'])expect(html).toContain(text);
   expect(html).not.toContain('Apply now');expect(html).not.toContain('₹');expect(html).not.toContain('seats available');
  }
  expect(renderToStaticMarkup(<CutnMcomCollegeSourceEvidence college={college} activeProgrammeCount={1}/>)).toBe('');
  expect(renderToStaticMarkup(<CutnMcomCourseSourceEvidence course={{...course,isDeleted:true}}/>)).toBe('');
 });
});
