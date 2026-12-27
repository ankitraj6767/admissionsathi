/** @vitest-environment jsdom */
import { cleanup,render,screen } from '@testing-library/react';
import { beforeEach,describe,it,expect,vi } from 'vitest';
import CourseDetailPage from '@/app/(public)/courses/[slug]/page';
import CourseAdmissionPage from '@/app/(public)/courses/[slug]/admission/page';
import { CourseSubpage } from '@/components/courses/course-subpage';
import { NcahpCourseAdvisory } from '@/components/courses/ncahp-course-advisory';
const state=vi.hoisted(()=>({course:{} as Record<string,unknown>,detail:vi.fn(),section:vi.fn()}));
vi.mock('next/navigation',()=>({usePathname:()=>'/courses/bpt',useRouter:()=>({push:vi.fn(),prefetch:vi.fn()}),notFound:()=>{throw Error('not found');},redirect:()=>{throw Error('redirect');}}));
vi.mock('@/components/analytics/view-count-tracker',()=>({ViewCountTracker:()=>null}));
vi.mock('@/services/course.service',()=>({getCourseDetail:state.detail,getCourseSection:state.section}));
const bpt={_id:'bpt',slug:'bpt',name:'Bachelor of Physiotherapy (BPT)',level:'Undergraduate',categoryName:'Paramedical',status:'published',isDeleted:false,durationMonths:54,durationLabel:'4.5 Years',studyModes:[],entranceExams:[],collegeCount:0,eligibility:'<p>Recorded eligibility copy</p>'};
const title='Official degree rules · 2026 update';
beforeEach(()=>{vi.clearAllMocks();state.course={...bpt};state.detail.mockImplementation(async()=>({course:state.course,specializations:[],colleges:[],related:[],articles:[]}));state.section.mockImplementation(async()=>({course:state.course,colleges:[],specializations:[]}));});
describe('course overview and admission NCAHP advisory',()=>{
    it('actual course overview and admission show mismatch without changing recorded duration or extra service reads',async()=>{
        const params=Promise.resolve({slug:'bpt'});render(await CourseDetailPage({params}));expect(screen.getByRole('heading',{name:title})).toBeInTheDocument();expect(screen.getByText('54 months')).toBeInTheDocument();expect(screen.getByText('5 years',{selector:'dd'})).toBeInTheDocument();expect(screen.getAllByText('4.5 Years').length).toBeGreaterThan(0);expect(screen.getByRole('link',{name:/2026 UGC Fifth Amendment/})).toHaveAttribute('href','https://www.ugc.gov.in/pdfnews/3b94684bb3344fd5aa26ee2035ad23c3.pdf#page=9');expect(state.detail).toHaveBeenCalledTimes(1);expect(state.section).not.toHaveBeenCalled();cleanup();vi.clearAllMocks();
        const element=await CourseAdmissionPage({params});render(await CourseSubpage(element.props));expect(screen.getByRole('heading',{name:title})).toBeInTheDocument();expect(screen.getByText('Recorded eligibility copy')).toBeInTheDocument();expect(screen.getByText(/whether earlier admissions are subject to the amended minimum/)).toBeInTheDocument();expect(state.section).toHaveBeenCalledExactlyOnceWith('bpt','admission');expect(state.detail).not.toHaveBeenCalled();
    });
    it('MPT explicitly retains earlier-admission exception, never presents generic title as current specialization',()=>{
        const {rerender}=render(<NcahpCourseAdvisory course={{...bpt,slug:'mpt',name:'Master of Physiotherapy (MPT)',level:'Postgraduate',durationMonths:24}}/>);expect(screen.getByRole('heading',{name:'Specialization-specific awards from academic year 2026–27'})).toBeInTheDocument();expect(screen.getByText(/Admissions made before 2026–27 may receive awards under the earlier UGC notification/)).toBeInTheDocument();expect(screen.getByRole('link',{name:/NCAHP communication/})).toHaveAttribute('href','https://www.ugc.gov.in/pdfnews/3b94684bb3344fd5aa26ee2035ad23c3.pdf#page=2');expect(screen.queryByText('Recorded duration is below the amended Gazette minimum')).toBeNull();
        rerender(<NcahpCourseAdvisory course={{...bpt,slug:'bot',name:'Bachelor of Occupational Therapy (BOT)',durationMonths:60}}/>);expect(screen.queryByRole('heading',{name:title})).toBeNull();
    });
    it('optometry exact issuer title source, and corrected duration removes advisory without changing catalogue state',()=>{
        const course={...bpt,slug:'b-optometry',name:'B.Optometry',durationMonths:48};const {rerender}=render(<NcahpCourseAdvisory course={course}/>);expect(screen.getByText('48 months')).toBeInTheDocument();expect(screen.getByRole('link',{name:/Issuer.s exact degree-title wording/})).toHaveAttribute('href','https://www.bvuniversity.edu.in/optometry/ug-programmes');expect(screen.getByRole('link',{name:/2026 minimum-duration change note/})).toHaveAttribute('href','https://www.ugc.gov.in/pdfnews/3b94684bb3344fd5aa26ee2035ad23c3.pdf#page=9');
        rerender(<NcahpCourseAdvisory course={{...course,durationMonths:60}}/>);expect(screen.queryByRole('heading',{name:title})).toBeNull();
    });
});
