/** @vitest-environment jsdom */
import { cleanup,render,screen } from '@testing-library/react';
import { beforeEach,describe,it,expect,vi } from 'vitest';
import CourseDetailPage from '@/app/(public)/courses/[slug]/page';
import CourseAdmissionPage from '@/app/(public)/courses/[slug]/admission/page';
import { CourseSubpage } from '@/components/courses/course-subpage';
import { ClatHistoricalCourseCoverage } from '@/components/courses/clat-historical-course-coverage';
const state=vi.hoisted(()=>({course:{} as Record<string,unknown>,detail:vi.fn(),section:vi.fn()}));
vi.mock('next/navigation',()=>({usePathname:()=>'/courses/ba-llb',useRouter:()=>({push:vi.fn(),prefetch:vi.fn()}),notFound:()=>{throw Error('not found');},redirect:()=>{throw Error('redirect');}}));
vi.mock('@/components/analytics/view-count-tracker',()=>({ViewCountTracker:()=>null}));
vi.mock('@/services/course.service',()=>({getCourseDetail:state.detail,getCourseSection:state.section}));
const ba={_id:'ba-llb',slug:'ba-llb',name:'BA LLB (Hons)',level:'Integrated',categoryName:'Law',status:'published',isDeleted:false,durationMonths:60,durationLabel:'5 Years',studyModes:[],entranceExams:[],collegeCount:0,eligibility:'<p>Recorded law eligibility copy</p>'};
const title='Exact CLAT historical law programme evidence';
beforeEach(()=>{vi.clearAllMocks();state.course={...ba};state.detail.mockImplementation(async()=>({course:state.course,specializations:[],colleges:[],related:[],articles:[]}));state.section.mockImplementation(async()=>({course:state.course,colleges:[],specializations:[]}));});
describe('CLAT source-only historical course evidence UI',()=>{
    it('actual overview + admission show two exact UG scope links without personal rank defaults and existing one-read budgets',async()=>{
        const params=Promise.resolve({slug:'ba-llb'});render(await CourseDetailPage({params}));expect(screen.getByRole('heading',{name:title})).toBeInTheDocument();
        expect(screen.getAllByRole('link',{name:'Open exact historical rank table →'}).map(a=>a.getAttribute('href'))).toEqual(['/clat-historical-ranks?programme=1','/clat-historical-ranks?programme=2']);
        expect(screen.getByText(/No rank, reservation category or horizontal\/vertical type is selected/)).toBeInTheDocument();expect(screen.getByText(/not verified live college-course relationships/)).toBeInTheDocument();
        expect(screen.queryByRole('heading',{name:'The West Bengal National University of Juridical Sciences'})).toBeNull();expect(state.detail).toHaveBeenCalledTimes(1);expect(state.section).not.toHaveBeenCalled();cleanup();vi.clearAllMocks();
        const page=await CourseAdmissionPage({params});render(await CourseSubpage(page.props));expect(screen.getByRole('heading',{name:title})).toBeInTheDocument();expect(screen.getByText('Recorded law eligibility copy')).toBeInTheDocument();expect(state.section).toHaveBeenCalledExactlyOnceWith('ba-llb','admission');expect(state.detail).not.toHaveBeenCalled();
    });
    it('LL.M. has three exact PG scopes, explicitly excludes separate IBL route and never crosslinks BBA',()=>{
        const {rerender}=render(<ClatHistoricalCourseCoverage course={{...ba,slug:'llm',name:'LLM',level:'Postgraduate',durationMonths:12}}/>);
        expect(screen.getAllByRole('link',{name:'Open exact historical rank table →'}).map(a=>a.getAttribute('href'))).toEqual(['/clat-pg-historical-ranks?programme=1','/clat-pg-historical-ranks?programme=2','/clat-pg-historical-ranks?programme=4']);
        expect(screen.getByText(/two-year Insolvency and Bankruptcy Laws award has its own 2026 entrance notification and is excluded/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/2026 separate two-year IBL LL.M. entrance notification/})).toHaveAttribute('href','https://nalsar.ac.in/wp-content/uploads/2026/05/LLM-IBL-Admission-Notification-2026-13-May-2026.pdf#page=3');
        rerender(<ClatHistoricalCourseCoverage course={{...ba,slug:'bba-llb',name:'BBA LLB'}}/>);expect(screen.queryByRole('heading',{name:title})).toBeNull();
    });
});
