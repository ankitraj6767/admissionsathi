/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';
import CollegeAdmissionsPage from '@/app/(public)/colleges/[slug]/admissions/page';
const reads=vi.hoisted(()=>({detail:vi.fn(),courses:vi.fn(),exams:vi.fn(),exists:vi.fn()}));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('not found');},useRouter:()=>({push:vi.fn(),prefetch:vi.fn()})}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:reads.detail,getCollegeDetailCourses:reads.courses,getCollegeExamLinks:reads.exams,checkCollegeProgrammeRelations:reads.exists}));
import raw1 from '../../../data/verified/general-zero-link-programme-reference-r74.json';
import raw2 from '../../../data/verified/general-zero-link-programme-reference-r75.json';
import raw from '../../../data/verified/general-zero-link-programme-reference-r76.json';
import {GeneralZeroLinkProgrammeReference} from '@/components/colleges/general-zero-link-programme-reference';
import {matchGeneralZeroLinkProgrammeReference,validateGeneralZeroLinkProgrammeReference3} from '@/lib/general-zero-link-programme-reference';
afterEach(cleanup);
const profile=(group:typeof raw.institutions[number])=>{
    const i=group.identity;
    return {_id:'profile',slug:group.profileSlug,name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:'Reviewed NIRF 2025 '+group.publicEvidence.sourceNote};
};
describe('third independent source-only university reference cohort',()=>{
    it('pins five further exact source IDs, ten references, disjoint old ten and preserves old manifests',()=>{
        expect(validateGeneralZeroLinkProgrammeReference3(raw)).toEqual(raw);
        expect(raw.institutions).toHaveLength(5);
        expect(raw.institutions.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(10);
        const all=[...raw1.institutions,...raw2.institutions,...raw.institutions];
        expect(new Set(all.map(g=>g.identity.sourceId)).size).toBe(15);
        expect(new Set(all.map(g=>g.profileSlug)).size).toBe(15);
        expect(all.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(30);
        for(const g of raw.institutions)expect(matchGeneralZeroLinkProgrammeReference(profile(g),0)?.identity.sourceId).toBe(g.identity.sourceId);
        const changed=structuredClone(raw);changed.institutions[0].programmes[0].sources[0].url+='?other=true';
        expect(()=>validateGeneralZeroLinkProgrammeReference3(changed)).toThrow();
    });
    it('requires known zero count and all exact published identity fields',()=>{
        for(const g of raw.institutions){
            const c=profile(g);
            for(const count of [1,null,-1,NaN])expect(matchGeneralZeroLinkProgrammeReference(c,count)).toBeNull();
            for(const change of [{_id:null},{slug:'other'},{name:'Other'},{cityName:'Other'},{stateName:'Other'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{contact:{website:'https://example.org'}},{dataSourceNote:'sample '+c.dataSourceNote},{dataSourceNote:'Unreviewed'},{dataSourceNote:c.dataSourceNote.replace(g.identity.sourceId,'WRONG')}])expect(matchGeneralZeroLinkProgrammeReference({...c,...change},0)).toBeNull();
        }
    });
    it('keeps IARI main-campus programme scope and exact physical PDF anchors without invented masters title',()=>{
        render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[0])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getByText(/exact degree title is not separately stated/)).toBeInTheDocument();
        const doctoral=screen.getByRole('heading',{name:'Ph.D. Agricultural Economics'}).closest('article')!;
        expect(within(doctoral).getByText(/New Delhi; historical cycle/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/New Delhi PG matrix, page 38/})).toHaveAttribute('href','https://iari.res.in/files/Information_Bulletin_30072026.pdf#page=38');
        expect(screen.getByRole('link',{name:/New Delhi Ph.D. matrix, page 39/})).toHaveAttribute('href','https://iari.res.in/files/Information_Bulletin_30072026.pdf#page=39');
    });
    it('separates BAU new State Quota policy from historic intake and SKUAST Jammu from Kashmir',()=>{
        const {rerender}=render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[1])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getAllByText('Issuer reference · 2026–27')).toHaveLength(2);
        expect(screen.getAllByText(/ICAR AIEEA/)).toHaveLength(2);
        expect(screen.getByText(/not a new programme-specific intake guarantee/)).toBeInTheDocument();
        rerender(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[2])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getAllByText('Issuer reference · 2025–26')).toHaveLength(2);
        expect(screen.getByText(/not SKUAST-Kashmir/)).toBeInTheDocument();
        expect(screen.getByText(/self-financing category/)).toBeInTheDocument();
    });
    it('labels colleges as institutions, preserves restricted BCA scope and historical GACBE source',()=>{
        const {rerender}=render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[3])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getByRole('heading',{name:'Official institution programme references'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'B.C.A. Computer Application (Hearing Impaired only)'})).toBeInTheDocument();
        expect(screen.getByText(/not present as an unrestricted general BCA offering/)).toBeInTheDocument();
        expect(screen.getAllByText(/Undated academic reference/)).toHaveLength(2);
        rerender(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[4])} view="courses" activeProgrammeCount={0}/>);
        expect(screen.getAllByText('Issuer reference · 2026–27')).toHaveLength(2);
        expect(screen.getByRole('heading',{name:'B.Sc. Information Technology'})).toBeInTheDocument();
        expect(screen.queryByText(/₹/)).toBeNull();
    });
    it('both real page entry points render exact references and do not add a relation read',async()=>{
        for(const g of raw.institutions){
            const c=profile(g);
            reads.detail.mockReset().mockResolvedValue({college:c});reads.courses.mockReset().mockResolvedValue([]);
            reads.exams.mockReset().mockResolvedValue([]);reads.exists.mockReset().mockResolvedValue(false);
            const params=Promise.resolve({slug:c.slug});
            const heading=g.identity.sourceId.startsWith('IR-C-C-')?'Official institution programme references':'Official university programme references';
            render(await CollegeCoursesPage({params}));
            expect(screen.getByRole('heading',{name:heading})).toBeInTheDocument();
            expect(screen.getByText('No published programmes yet')).toBeInTheDocument();
            for(const p of g.programmes)expect(screen.getByRole('heading',{name:p.title})).toBeInTheDocument();
            expect(reads.courses).toHaveBeenCalledExactlyOnceWith(c._id);
            expect(reads.exists).not.toHaveBeenCalled();
            cleanup();reads.courses.mockClear();
            render(await CollegeAdmissionsPage({params}));
            expect(screen.getByRole('heading',{name:heading})).toBeInTheDocument();
            expect(reads.courses).toHaveBeenCalledExactlyOnceWith(c._id);
            expect(reads.exists).not.toHaveBeenCalled();
            cleanup();reads.courses.mockRejectedValueOnce(Error('course read unavailable'));
            render(await CollegeAdmissionsPage({params}));
            expect(screen.queryByRole('heading',{name:heading})).toBeNull();
            cleanup();
        }
    });
});
