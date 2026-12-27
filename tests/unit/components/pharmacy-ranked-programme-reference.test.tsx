/** @vitest-environment jsdom */
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';
import CollegeAdmissionsPage from '@/app/(public)/colleges/[slug]/admissions/page';
const reads=vi.hoisted(()=>({detail:vi.fn(),courses:vi.fn(),exams:vi.fn(),exists:vi.fn()}));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('not found');},useRouter:()=>({push:vi.fn(),prefetch:vi.fn()})}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:reads.detail,getCollegeDetailCourses:reads.courses,getCollegeExamLinks:reads.exams,checkCollegeProgrammeRelations:reads.exists}));
import raw from '../../../data/verified/pharmacy-ranked-programme-reference-r69.json';
import {PharmacyRankedProgrammeReference} from '@/components/colleges/pharmacy-ranked-programme-reference';
import {matchPharmacyProgrammeReference,validatePharmacyProgrammeReference} from '@/lib/pharmacy-ranked-programme-reference';
afterEach(cleanup);
const profile=(group:typeof raw.institutions[number])=>{
 const i=group.identity;return {_id:'profile',slug:group.profileSlug,name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:`Reviewed identity (${i.sourceId}): ${i.rankingSource}.`};
};
describe('source-only ranked pharmacy programme gap',()=>{
 it('pins 33 exact programme labels across four exact reviewed institution identities',()=>{
  expect(validatePharmacyProgrammeReference(raw)).toEqual(raw);
  expect(raw.institutions.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(33);
  for(const group of raw.institutions)expect(matchPharmacyProgrammeReference(profile(group),0)?.identity.sourceId).toBe(group.identity.sourceId);
  const changed=structuredClone(raw);changed.institutions[0].programmes[0].title+=' invented';expect(()=>validatePharmacyProgrammeReference(changed)).toThrow();
 });
 it('withholds active/nonzero/unavailable and mismatched campus/publication identity',()=>{
  const c=profile(raw.institutions[0]);
  for(const active of [1,null,-1,NaN])expect(matchPharmacyProgrammeReference(c,active)).toBeNull();
  for(const change of [{slug:'other'},{name:'Other'},{cityName:'Other'},{stateName:'Other'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{contact:{website:'https://example.org'}},{dataSourceNote:'sample '+c.dataSourceNote},{dataSourceNote:'Unreviewed'}])expect(matchPharmacyProgrammeReference({...c,...change},0)).toBeNull();
 });
 it('JSS Ooty never invents duration, cycle, fees or route; different campus and active rows withheld',()=>{
  const group=raw.institutions.find(g=>g.identity.sourceId==='IR-P-C-35006')!;
  const c=profile(group),{rerender}=render(<PharmacyRankedProgrammeReference college={c} view="admissions" activeProgrammeCount={0}/>);
  expect(screen.getByRole('heading',{name:'Bachelor of Pharmacy (B.Pharm)'})).toBeInTheDocument();
  expect(screen.getAllByText(/Duration not verified/)).toHaveLength(14);
  expect(screen.getAllByText(/Exact admission route not verified/)).toHaveLength(14);
  rerender(<PharmacyRankedProgrammeReference college={{...c,cityName:'Mysuru'}} view="admissions" activeProgrammeCount={0}/>);
  expect(screen.queryByRole('heading',{name:'Official pharmacy programme references'})).toBeNull();
 });
 it('Goa historical GPAT scope preserves exceptional fallback and links to physical PDF pages',()=>{
  const c=profile(raw.institutions.find(g=>g.identity.sourceId==='IR-P-C-30858')!);
  render(<PharmacyRankedProgrammeReference college={c} view="admissions" activeProgrammeCount={0}/>);
  expect(screen.getAllByText(/2026–27 historical prospectus/)).toHaveLength(4);
  expect(screen.getAllByText(/non-GPAT merit consideration/)).toHaveLength(4);
  expect(screen.getAllByRole('link',{name:/PDF page 4/})).toHaveLength(4);
  expect(screen.queryByText(/₹/)).toBeNull();
 });
 it('actual courses and admissions pages expose only source references with the existing course read; unavailable admission suppresses panel',async()=>{
  const c=profile(raw.institutions.find(g=>g.identity.sourceId==='IR-P-C-30858')!);
  reads.detail.mockReset().mockResolvedValue({college:c});reads.courses.mockReset().mockResolvedValue([]);
  reads.exams.mockReset().mockResolvedValue([]);reads.exists.mockReset().mockResolvedValue(false);
  const params=Promise.resolve({slug:c.slug});
  render(await CollegeCoursesPage({params}));
  expect(screen.getByRole('heading',{name:'Official pharmacy programme references'})).toBeInTheDocument();
  expect(screen.getByText('No published programmes yet')).toBeInTheDocument();
  expect(reads.courses).toHaveBeenCalledExactlyOnceWith(c._id);
  cleanup();reads.courses.mockClear();
  render(await CollegeAdmissionsPage({params}));
  expect(screen.getByRole('heading',{name:'Official pharmacy programme references'})).toBeInTheDocument();
  expect(reads.courses).toHaveBeenCalledExactlyOnceWith(c._id);
  cleanup();reads.courses.mockRejectedValueOnce(Error('course read unavailable'));
  render(await CollegeAdmissionsPage({params}));
  expect(screen.queryByRole('heading',{name:'Official pharmacy programme references'})).toBeNull();
 });

});
