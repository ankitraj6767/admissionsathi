/** @vitest-environment jsdom */
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';
import CollegeAdmissionsPage from '@/app/(public)/colleges/[slug]/admissions/page';
import raw from '../../../data/verified/dental-medical-ranked-programme-reference-r70.json';
import {DentalMedicalRankedProgrammeReference} from '@/components/colleges/dental-medical-ranked-programme-reference';
import {matchDentalMedicalProgrammeReference,validateDentalMedicalProgrammeReference} from '@/lib/dental-medical-ranked-programme-reference';
const reads=vi.hoisted(()=>({detail:vi.fn(),courses:vi.fn(),exams:vi.fn(),exists:vi.fn()}));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('not found');},useRouter:()=>({push:vi.fn(),prefetch:vi.fn()})}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:reads.detail,getCollegeDetailCourses:reads.courses,getCollegeExamLinks:reads.exams,checkCollegeProgrammeRelations:reads.exists}));
afterEach(cleanup);
const profile=(group:typeof raw.institutions[number])=>{
 const i=group.identity;return {_id:'profile',slug:group.profileSlug,name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:`Reviewed identity (${i.sourceId}): ${i.rankingSource}.`};
};
describe('ranked dental/medical programme source references',()=>{
 it('pins 30 literal selected records to four exact identities; byte exceptions narrowly scoped',()=>{
  expect(validateDentalMedicalProgrammeReference(raw)).toEqual(raw);
  expect(raw.institutions.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(30);
  for(const group of raw.institutions)expect(matchDentalMedicalProgrammeReference(profile(group),0)?.identity.sourceId).toBe(group.identity.sourceId);
  const changed=structuredClone(raw);changed.institutions[0].programmes[0].title+=' invented';expect(()=>validateDentalMedicalProgrammeReference(changed)).toThrow();
 });
 it('withholds active/unavailable and mismatched exact publication or institution',()=>{
  const c=profile(raw.institutions.find(g=>g.identity.sourceId==='IR-D-U-0688')!);
  for(const v of [1,null,-1,NaN])expect(matchDentalMedicalProgrammeReference(c,v)).toBeNull();
  for(const change of [{slug:'other'},{name:'Other'},{cityName:'Bhubaneswar'},{stateName:'Other'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{contact:{website:'https://example.org'}},{dataSourceNote:'demo '+c.dataSourceNote},{dataSourceNote:'Unreviewed'}])expect(matchDentalMedicalProgrammeReference({...c,...change},0)).toBeNull();
 });
 it('Yenepoya dental 2026 source preserves nine historical specialities and explicit exam discrepancy',()=>{
  const c=profile(raw.institutions.find(g=>g.identity.sourceId==='IR-N-C-8528')!);
  render(<DentalMedicalRankedProgrammeReference college={c} view="admissions" activeProgrammeCount={0}/>);
  expect(screen.getByText(/Source discrepancy:/)).toBeInTheDocument();
  expect(screen.getAllByText(/exact examination identity is therefore unverified/)).toHaveLength(9);
  expect(screen.getByText(/NEET UG 2026 and MCC registration/)).toBeInTheDocument();
  expect(screen.getByRole('heading',{name:'MDS - ORAL & MAXILLOFACIAL PATHOLOGY AND ORAL MICROBILOGY'})).toBeInTheDocument();
  expect(screen.getAllByRole('link',{name:/MDS notice · PDF page 3/})).toHaveLength(9);
  expect(screen.queryByText(/₹/)).toBeNull();
 });
 it('Rishikesh undated source and old AHS guideline are distinguished; conflicting optometry duration omitted',()=>{
  const c=profile(raw.institutions.find(g=>g.identity.sourceId==='IR-D-U-0691')!);
  render(<DentalMedicalRankedProgrammeReference college={c} view="admissions" activeProgrammeCount={0}/>);
  expect(screen.getByRole('heading',{name:/MEDICAL LABORATORY TECHNOLOGY/})).toBeInTheDocument();
  expect(screen.getByText(/not a present-day regulatory duration claim/)).toBeInTheDocument();
  expect(screen.getAllByRole('link',{name:/Issuer programme list/})[0]).toHaveAttribute('href','https://aiimsrishikesh.edu.in/a1_1/?page_id=8183');
  expect(screen.queryByRole('heading',{name:/OPTOMETRY/})).toBeNull();
 });
 it('actual courses/admissions preserve existing one-read budget; unavailable admission suppresses source panel',async()=>{
  const c=profile(raw.institutions.find(g=>g.identity.sourceId==='IR-D-U-0688')!);
  reads.detail.mockReset().mockResolvedValue({college:c});reads.courses.mockReset().mockResolvedValue([]);
  reads.exams.mockReset().mockResolvedValue([]);reads.exists.mockReset().mockResolvedValue(false);
  const params=Promise.resolve({slug:c.slug});
  render(await CollegeCoursesPage({params}));
  expect(screen.getByRole('heading',{name:'Official dental and medical programme references'})).toBeInTheDocument();
  expect(screen.getByText('No published programmes yet')).toBeInTheDocument();
  expect(reads.courses).toHaveBeenCalledExactlyOnceWith(c._id);
  cleanup();reads.courses.mockClear();
  render(await CollegeAdmissionsPage({params}));
  expect(screen.getByRole('heading',{name:'Official dental and medical programme references'})).toBeInTheDocument();
  expect(reads.courses).toHaveBeenCalledExactlyOnceWith(c._id);
  cleanup();reads.courses.mockRejectedValueOnce(Error('unavailable'));
  render(await CollegeAdmissionsPage({params}));
  expect(screen.queryByRole('heading',{name:'Official dental and medical programme references'})).toBeNull();
 });
});
