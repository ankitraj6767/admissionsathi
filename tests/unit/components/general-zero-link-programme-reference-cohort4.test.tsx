/** @vitest-environment jsdom */
import {cleanup,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';
import CollegeAdmissionsPage from '@/app/(public)/colleges/[slug]/admissions/page';
const reads=vi.hoisted(()=>({detail:vi.fn(),courses:vi.fn(),exams:vi.fn(),exists:vi.fn()}));
vi.mock('next/navigation',()=>({notFound:()=>{throw Error('not found');},useRouter:()=>({push:vi.fn(),prefetch:vi.fn()})}));
vi.mock('@/services/college.service',()=>({getCollegeDetail:reads.detail,getCollegeDetailCourses:reads.courses,getCollegeExamLinks:reads.exams,checkCollegeProgrammeRelations:reads.exists}));
import raw1 from '../../../data/verified/general-zero-link-programme-reference-r74.json';
import raw2 from '../../../data/verified/general-zero-link-programme-reference-r75.json';
import raw3 from '../../../data/verified/general-zero-link-programme-reference-r76.json';
import raw from '../../../data/verified/general-zero-link-programme-reference-r77.json';
import {GeneralZeroLinkProgrammeReference} from '@/components/colleges/general-zero-link-programme-reference';
import {matchGeneralZeroLinkProgrammeReference,validateGeneralZeroLinkProgrammeReference4} from '@/lib/general-zero-link-programme-reference';
afterEach(cleanup);
const profile=(group:typeof raw.institutions[number])=>{
    const i=group.identity;
    return {_id:'profile',slug:group.profileSlug,name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:'Reviewed NIRF 2025 '+group.publicEvidence.sourceNote};
};
describe('fourth independent source-only institution reference cohort',()=>{
    it('pins three further exact source IDs, seven references, disjoint old fifteen and preserves old manifests',()=>{
        expect(validateGeneralZeroLinkProgrammeReference4(raw)).toEqual(raw);
        expect(raw.institutions).toHaveLength(3);
        expect(raw.institutions.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(7);
        const all=[...raw1.institutions,...raw2.institutions,...raw3.institutions,...raw.institutions];
        expect(new Set(all.map(g=>g.identity.sourceId)).size).toBe(18);
        expect(new Set(all.map(g=>g.profileSlug)).size).toBe(18);
        expect(all.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(37);
        for(const g of raw.institutions)expect(matchGeneralZeroLinkProgrammeReference(profile(g),0)?.identity.sourceId).toBe(g.identity.sourceId);
        const changed=structuredClone(raw);changed.institutions[0].programmes[0].sources[0].url+='?other=true';
        expect(()=>validateGeneralZeroLinkProgrammeReference4(changed)).toThrow();
    });
    it('requires known zero count and all exact published identity fields',()=>{
        for(const g of raw.institutions){
            const c=profile(g);
            for(const count of [1,null,-1,NaN])expect(matchGeneralZeroLinkProgrammeReference(c,count)).toBeNull();
            for(const change of [{_id:null},{slug:'other'},{name:'Other'},{cityName:'Other'},{stateName:'Other'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{contact:{website:'https://example.org'}},{dataSourceNote:'sample '+c.dataSourceNote},{dataSourceNote:'Unreviewed'},{dataSourceNote:c.dataSourceNote.replace(g.identity.sourceId,'WRONG')}])expect(matchGeneralZeroLinkProgrammeReference({...c,...change},0)).toBeNull();
        }
    });
    it('preserves separate IVRI entrance routes',()=>{
        render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[0])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getByText(/NEET UG merit/)).toBeInTheDocument();
        expect(screen.getByText(/ICAR All India Entrance Examination/)).toBeInTheDocument();
        expect(screen.getByText(/one-year internship/)).toBeInTheDocument();
        expect(screen.getAllByText(/Undated academic reference/)).toHaveLength(2);
    });
    it('keeps institution shift distinctions and undated source scopes',()=>{
        const {rerender}=render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[1])} view="courses" activeProgrammeCount={0}/>);
        expect(screen.getByRole('heading',{name:'Official institution programme references'})).toBeInTheDocument();
        expect(screen.getAllByText('Issuer reference · 2026–27')).toHaveLength(3);
        expect(screen.getByText(/Not Alagappa University/)).toBeInTheDocument();
        expect(screen.getByText(/No Shift II offering inferred/)).toBeInTheDocument();
        rerender(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[2])} view="courses" activeProgrammeCount={0}/>);
        expect(screen.getAllByText(/Undated academic reference/)).toHaveLength(2);
        expect(screen.getByRole('heading',{name:'M.Sc. Statistics'})).toBeInTheDocument();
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
