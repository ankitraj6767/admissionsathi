/** @vitest-environment jsdom */
import { cleanup,render,screen } from '@testing-library/react';
import { beforeEach,describe,it,expect,vi } from 'vitest';
import CourseDetailPage from '@/app/(public)/courses/[slug]/page';
import CourseAdmissionPage from '@/app/(public)/courses/[slug]/admission/page';
import { CourseSubpage } from '@/components/courses/course-subpage';
import { MbaHistoricalCapDiscovery } from '@/components/courses/mba-historical-cap-discovery';
import cap from '../../../data/verified/maharashtra-mba-cap-r2-2026-open-stage1.json';
import exams from '../../../data/verified/exam-identities-cohort-1.json';
const state=vi.hoisted(()=>({course:{} as Record<string,unknown>,detail:vi.fn(),section:vi.fn()}));
vi.mock('next/navigation',()=>({usePathname:()=>'/courses/mba',useRouter:()=>({push:vi.fn(),prefetch:vi.fn()}),notFound:()=>{throw Error('not found');},redirect:()=>{throw Error('redirect');}}));
vi.mock('@/components/analytics/view-count-tracker',()=>({ViewCountTracker:()=>null}));
vi.mock('@/services/course.service',()=>({getCourseDetail:state.detail,getCourseSection:state.section}));
const mba={_id:'mba',slug:'mba',name:'Master of Business Administration (MBA)',level:'Postgraduate',categoryName:'Management',status:'published',isDeleted:false,durationMonths:24,durationLabel:'2 Years',studyModes:[],entranceExams:[],collegeCount:0,eligibility:'<p>Recorded MBA eligibility copy</p>'};
const title='Explore official MBA admission evidence';
beforeEach(()=>{cleanup();vi.clearAllMocks();state.course={...mba};state.detail.mockImplementation(async()=>({course:state.course,specializations:[],colleges:[],related:[],articles:[]}));state.section.mockImplementation(async()=>({course:state.course,colleges:[],specializations:[]}));});
describe('MBA source-only CAP discovery',()=>{
    it('pins literal M. B. A. source denominator and the existing exact issuer-backed course identity',()=>{
        const rows=cap.records.filter(r=>r.programme==='M. B. A.');
        expect(rows).toHaveLength(498);
        expect(new Set(rows.map(r=>r.instituteCode+'|'+r.choiceCode)).size).toBe(319);
        expect(cap.records).toHaveLength(648);
        expect(cap.round).toBe('CAP Round-II');expect(cap.stage).toBe('Stage-I');
        const exam=exams.exams.find(e=>e.slug==='mah-mba-mms-cet');
        expect(exam?.courseLinks).toContainEqual({slug:mba.slug,name:mba.name,level:mba.level,sourceUrl:'https://cetcell.mahacet.org/wp-content/uploads/2023/12/MAH-MBA-MMS-CET-2026-Information-Brochure.pdf#page=1'});
    });
    it('actual overview and admission expose unparameterized separate source routes with one existing read',async()=>{
        const params=Promise.resolve({slug:'mba'});
        render(await CourseDetailPage({params}));
        expect(screen.getByRole('heading',{name:title})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Explore Maharashtra MBA\/MMS historical cutoffs/})).toHaveAttribute('href','/maharashtra-mba-cap-historical-cutoffs');
        expect(screen.getByRole('link',{name:/Official MBA institution admission policies/})).toHaveAttribute('href','/mba-admission-policies');
        expect(screen.getByRole('link',{name:/Separate CAT IIM minimum criteria/})).toHaveAttribute('href','/cat-minimum-percentile-criteria');
        expect(screen.getByText(/No personal rank, score or seat pool is chosen/)).toBeInTheDocument();
        expect(screen.getByText(/not a verified live college-course relationship/)).toBeInTheDocument();
        expect(state.detail).toHaveBeenCalledTimes(1);expect(state.section).not.toHaveBeenCalled();
        cleanup();vi.clearAllMocks();
        const page=await CourseAdmissionPage({params});render(await CourseSubpage(page.props));
        expect(screen.getByRole('heading',{name:title})).toBeInTheDocument();
        expect(screen.getByText('Recorded MBA eligibility copy')).toBeInTheDocument();
        expect(state.section).toHaveBeenCalledExactlyOnceWith('mba','admission');expect(state.detail).not.toHaveBeenCalled();
    });
    it('withholds distinct awards, altered identity and legacy malformed publication flags',()=>{
        const {rerender}=render(<MbaHistoricalCapDiscovery course={mba}/>);
        expect(screen.getByRole('heading',{name:title})).toBeInTheDocument();
        for(const difference of [
            {slug:'mms',name:'Master of Management Studies (MMS)'},{slug:'pgdm',name:'PGDM'},{slug:'mba-finance',name:'MBA Finance'},
            {name:'MBA'},{categoryName:'Engineering'},{level:'Integrated'},{durationMonths:60},{durationMonths:'24'},{status:'draft'},{status:['published']},{isDeleted:true},{isDeleted:undefined},
        ]){
            rerender(<MbaHistoricalCapDiscovery course={{...mba,...difference}}/>);
            expect(screen.queryByRole('heading',{name:title})).toBeNull();
        }
    });
});
