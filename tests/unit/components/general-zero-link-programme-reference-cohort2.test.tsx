/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';
import CollegeAdmissionsPage from '@/app/(public)/colleges/[slug]/admissions/page';
const reads=vi.hoisted(()=>({detail:vi.fn(),courses:vi.fn(),exams:vi.fn(),exists:vi.fn()}));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('not found');},useRouter:()=>({push:vi.fn(),prefetch:vi.fn()})}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:reads.detail,getCollegeDetailCourses:reads.courses,getCollegeExamLinks:reads.exams,checkCollegeProgrammeRelations:reads.exists}));
import raw1 from '../../../data/verified/general-zero-link-programme-reference-r74.json';
import raw from '../../../data/verified/general-zero-link-programme-reference-r75.json';
import {GeneralZeroLinkProgrammeReference} from '@/components/colleges/general-zero-link-programme-reference';
import {matchGeneralZeroLinkProgrammeReference,validateGeneralZeroLinkProgrammeReference2} from '@/lib/general-zero-link-programme-reference';
afterEach(cleanup);
const profile=(group:typeof raw.institutions[number])=>{
    const i=group.identity;
    return {_id:'profile',slug:group.profileSlug,name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:'Reviewed NIRF 2025 '+group.publicEvidence.sourceNote};
};
describe('second independent source-only university reference cohort',()=>{
    it('pins five further exact source IDs, ten references, disjoint old five and preserves old manifest',()=>{
        expect(validateGeneralZeroLinkProgrammeReference2(raw)).toEqual(raw);
        expect(raw.institutions).toHaveLength(5);
        expect(raw.institutions.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(10);
        const all=[...raw1.institutions,...raw.institutions];
        expect(new Set(all.map(g=>g.identity.sourceId)).size).toBe(10);
        expect(new Set(all.map(g=>g.profileSlug)).size).toBe(10);
        expect(all.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(20);
        for(const g of raw.institutions)expect(matchGeneralZeroLinkProgrammeReference(profile(g),0)?.identity.sourceId).toBe(g.identity.sourceId);
        const changed=structuredClone(raw);changed.institutions[0].programmes[0].sources[0].url+='?other=true';
        expect(()=>validateGeneralZeroLinkProgrammeReference2(changed)).toThrow();
    });
    it('requires known zero count and all exact published identity fields',()=>{
        for(const g of raw.institutions){
            const c=profile(g);
            for(const count of [1,null,-1,NaN])expect(matchGeneralZeroLinkProgrammeReference(c,count)).toBeNull();
            for(const change of [{_id:null},{slug:'other'},{name:'Other'},{cityName:'Other'},{stateName:'Other'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{contact:{website:'https://example.org'}},{dataSourceNote:'sample '+c.dataSourceNote},{dataSourceNote:'Unreviewed'},{dataSourceNote:c.dataSourceNote.replace(g.identity.sourceId,'WRONG')}])expect(matchGeneralZeroLinkProgrammeReference({...c,...change},0)).toBeNull();
        }
    });
    it('preserves signed Gauhati cycle distinctions and exact Assam residency scope',()=>{
        render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[0])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getByText('Issuer reference · 2026–27')).toBeInTheDocument();
        expect(screen.getByText('Issuer reference · 2027–28')).toBeInTheDocument();
        expect(screen.getByText(/Assam permanent-resident certificate restriction/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/GUIST signed admission notice/})).toHaveAttribute('href','https://gauhati.ac.in/wp-content/uploads/2026/07/btech-admission-2026-27.pdf#page=1');
    });
    it('keeps SPPU PUMBA main campus separate, Gujarat conflict explicit, and CAU constituent scope',()=>{
        const {rerender}=render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[2])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getByText(/not Nashik sub-centre/)).toBeInTheDocument();
        const mba=screen.getByRole('heading',{name:'MBA'}).closest('article')!;
        expect(within(mba).queryByText(/OEE/)).toBeNull();
        expect(screen.getAllByRole('link',{name:/University department annexure, page 5/})).toHaveLength(2);
        rerender(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[3])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getByText(/ACPC merit in 2026 but CMAT 2025/)).toBeInTheDocument();
        expect(screen.getByText(/Exact admission route not verified/)).toBeInTheDocument();
        expect(screen.queryByText(/₹/)).toBeNull();
        rerender(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[4])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getAllByText(/Undated academic reference/)).toHaveLength(2);
        expect(screen.getAllByText(/Duration not verified/)).toHaveLength(2);
        expect(screen.getByText(/constituent College of Agriculture, Imphal/)).toBeInTheDocument();
    });
    it('both real page entry points render exact references and do not add a relation read',async()=>{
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
