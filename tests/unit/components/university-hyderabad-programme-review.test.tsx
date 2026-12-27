/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';
import CollegeAdmissionsPage from '@/app/(public)/colleges/[slug]/admissions/page';
import { UniversityHyderabadProgrammeReview } from '@/components/colleges/university-hyderabad-programme-review';

const mocks=vi.hoisted(()=>({profile:{} as Record<string,unknown>,detail:vi.fn(),courses:vi.fn(),exams:vi.fn(),exists:vi.fn()}));
vi.mock('next/navigation',()=>({notFound:()=>{throw new Error('not found');}, useRouter:()=>({push:vi.fn(),prefetch:vi.fn()})}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:mocks.detail,getCollegeDetailCourses:mocks.courses,getCollegeExamLinks:mocks.exams,checkCollegeProgrammeRelations:mocks.exists}));
const fixture={_id:'reviewed-uoh',slug:'university-of-hyderabad',name:'University of Hyderabad',cityName:'Hyderabad',stateName:'Telangana',status:'published',isDeleted:false,ownership:'Government',contact:{website:'https://www.uohyd.ac.in/'},dataSourceNote:'Source (IR-O-U-0042): https://www.nirfindia.org/Rankings/2025/UniversityRanking.html. Reviewed.',courses:[],examsAccepted:[]};
const title='University of Hyderabad · 2026–27 programme references';
beforeEach(()=>{vi.clearAllMocks();mocks.profile={...fixture};mocks.detail.mockResolvedValue({college:mocks.profile});mocks.courses.mockResolvedValue([]);mocks.exams.mockResolvedValue([]);mocks.exists.mockResolvedValue(false);});

describe('UoH official historical programme research on actual student routes',()=>{
    it('shows exact source records and cautious candidate labels, separate from active relations',()=>{
        const {container,rerender}=render(<UniversityHyderabadProgrammeReview college={fixture}/>);
        expect(screen.getByRole('heading',{name:title})).toBeInTheDocument();
        expect(container.querySelectorAll('details')).toHaveLength(10);
        expect(screen.getByText(/3 exact catalogue degree candidates; 7 distinct awards not mapped/)).toBeInTheDocument();
        const general=screen.getByText('MBA (General)').closest('details')!;general.open=true;
        expect(within(general).getByText('One of CAT 2025, MAT 2025 or CMAT 2026 for shortlisting')).toBeInTheDocument();
        expect(within(general).getByRole('link',{name:/General MBA admission notice/})).toHaveAttribute('href','https://acad.uohyd.ac.in/mba26.html');
        const executive=screen.getByText('MBA (Executive)').closest('details')!;executive.open=true;
        expect(within(executive).getByText('4 semesters · months not established')).toBeInTheDocument();
        expect(within(executive).getByText('Weekend classes (Saturday and Sunday)')).toBeInTheDocument();
        expect(within(executive).getByText(/No exact reviewed canonical Course identity established/)).toBeInTheDocument();
        expect([...container.querySelectorAll('a')].every(a=>a.getAttribute('href')?.startsWith('https://')&&a.rel==='noopener noreferrer')).toBe(true);
        rerender(<UniversityHyderabadProgrammeReview college={{...fixture,cityName:'Other'}}/>);
        expect(screen.queryByRole('heading',{name:title})).toBeNull();
    });
    it('renders in both existing pages with the existing read budget and live empty state',async()=>{
        const params=Promise.resolve({slug:fixture.slug});
        render(await CollegeCoursesPage({params}));
        expect(screen.getByRole('heading',{name:title})).toBeInTheDocument();
        expect(screen.getByText('No published programmes yet')).toBeInTheDocument();
        expect(mocks.detail).toHaveBeenCalledTimes(1);expect(mocks.courses).toHaveBeenCalledTimes(1);expect(mocks.exists).not.toHaveBeenCalled();expect(mocks.exams).not.toHaveBeenCalled();
        cleanup();vi.clearAllMocks();
        render(await CollegeAdmissionsPage({params}));
        expect(screen.getByRole('heading',{name:title})).toBeInTheDocument();
        expect(mocks.detail).toHaveBeenCalledTimes(1);expect(mocks.courses).toHaveBeenCalledTimes(1);expect(mocks.exams).toHaveBeenCalledTimes(1);expect(mocks.exists).not.toHaveBeenCalled();
    });
});
