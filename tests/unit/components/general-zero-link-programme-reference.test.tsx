/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';
import CollegeAdmissionsPage from '@/app/(public)/colleges/[slug]/admissions/page';
const reads=vi.hoisted(()=>({detail:vi.fn(),courses:vi.fn(),exams:vi.fn(),exists:vi.fn()}));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('not found');},useRouter:()=>({push:vi.fn(),prefetch:vi.fn()})}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:reads.detail,getCollegeDetailCourses:reads.courses,getCollegeExamLinks:reads.exams,checkCollegeProgrammeRelations:reads.exists}));
import raw from '../../../data/verified/general-zero-link-programme-reference-r74.json';
import {GeneralZeroLinkProgrammeReference} from '@/components/colleges/general-zero-link-programme-reference';
import {matchGeneralZeroLinkProgrammeReference,validateGeneralZeroLinkProgrammeReference} from '@/lib/general-zero-link-programme-reference';
afterEach(cleanup);
const profile=(group:typeof raw.institutions[number])=>{
    const i=group.identity;
    return {_id:'profile',slug:group.profileSlug,name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:i.rankingSource?'NIRF 2025 Engineering #48 '+group.publicEvidence.sourceNote:group.publicEvidence.sourceNote};
};
describe('source-only zero published university programme view',()=>{
    it('pins ten source programme references across five exact canonical identities; not a canonical programme import',()=>{
        expect(validateGeneralZeroLinkProgrammeReference(raw)).toEqual(raw);
        expect(raw.institutions).toHaveLength(5);
        expect(raw.institutions.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(10);
        for(const g of raw.institutions)expect(matchGeneralZeroLinkProgrammeReference(profile(g),0)?.identity.sourceId).toBe(g.identity.sourceId);
        const changed=structuredClone(raw);changed.institutions[0].programmes[0].sources[0].url+='?other=true';
        expect(()=>validateGeneralZeroLinkProgrammeReference(changed)).toThrow();
    });
    it('withholds nonzero, unknown, draft, deleted and changed exact identity',()=>{
        for(const g of raw.institutions){
            const c=profile(g);
            for(const count of [1,null,-1,NaN])expect(matchGeneralZeroLinkProgrammeReference(c,count)).toBeNull();
            for(const change of [{_id:null},{slug:'other'},{name:'Other'},{cityName:'Other'},{stateName:'Other'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{contact:{website:'https://example.org'}},{dataSourceNote:'sample '+c.dataSourceNote},{dataSourceNote:'Unreviewed'}])expect(matchGeneralZeroLinkProgrammeReference({...c,...change},0)).toBeNull();
            if(!g.identity.rankingSource)expect(matchGeneralZeroLinkProgrammeReference({...c,dataSourceNote:c.dataSourceNote+' extra'},0)).toBeNull();
        }
    });
    it('preserves unknown cycle, explicit PDF source and no invented qualification on Ashoka',()=>{
        const c=profile(raw.institutions[0]);
        render(<GeneralZeroLinkProgrammeReference college={c} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getAllByText(/Undated academic reference/)).toHaveLength(2);
        expect(screen.getAllByText(/Exact admission route not verified/)).toHaveLength(2);
        for(const link of screen.getAllByRole('link',{name:/undergraduate brochure, page 2/})){
            expect(link).toHaveAttribute('href','https://www.ashoka.edu.in/wp-content/uploads/2021/06/UG_Brochure.pdf#page=2');
            expect(link).toHaveAttribute('rel','noopener noreferrer');
        }
        expect(screen.queryByText(/₹/)).toBeNull();
    });
    it('separates FLAME FDAT from general FEAT and identifies new Ahmedabad economics degree',()=>{
        const c=profile(raw.institutions[1]);
        const {rerender}=render(<GeneralZeroLinkProgrammeReference college={c} view="admissions" activeProgrammeCount={0}/>);
        const design=screen.getByRole('heading',{name:'Bachelor of Design (B.Des)'}).closest('article')!;
        expect(within(design).getByText(/FDAT and a separate online interview/)).toBeInTheDocument();
        expect(within(design).queryByText(/FEAT/)).toBeNull();
        rerender(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[2])} view="courses" activeProgrammeCount={0}/>);
        expect(screen.getByText(/in place of the earlier BA Honours offering/)).toBeInTheDocument();
        expect(screen.queryByRole('heading',{name:'BA (Hons)'})).toBeNull();
        rerender(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[4])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getByText(/No numeric eligibility claim is made/)).toBeInTheDocument();
        expect(screen.queryByText(/55%|60%|₹/)).toBeNull();
    });
    it('renders both real page entry points with no additional relation read on the five exact profiles',async()=>{
        for(const g of raw.institutions){
            const c=profile(g);
            reads.detail.mockReset().mockResolvedValue({college:c});reads.courses.mockReset().mockResolvedValue([]);
            reads.exams.mockReset().mockResolvedValue([]);reads.exists.mockReset().mockResolvedValue(false);
            const params=Promise.resolve({slug:c.slug});
            render(await CollegeCoursesPage({params}));
            expect(screen.getByRole('heading',{name:'Official university programme references'})).toBeInTheDocument();
            expect(screen.getByText('No published programmes yet')).toBeInTheDocument();
            for(const p of g.programmes)expect(screen.getByRole('heading',{name:p.title})).toBeInTheDocument();
            expect(reads.courses).toHaveBeenCalledExactlyOnceWith(c._id);
            expect(reads.exists).not.toHaveBeenCalled();
            cleanup();reads.courses.mockClear();
            render(await CollegeAdmissionsPage({params}));
            expect(screen.getByRole('heading',{name:'Official university programme references'})).toBeInTheDocument();
            expect(reads.courses).toHaveBeenCalledExactlyOnceWith(c._id);
            expect(reads.exists).not.toHaveBeenCalled();
            cleanup();reads.courses.mockRejectedValueOnce(Error('course read unavailable'));
            render(await CollegeAdmissionsPage({params}));
            expect(screen.queryByRole('heading',{name:'Official university programme references'})).toBeNull();
            cleanup();
        }
    });
});
