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
import raw4 from '../../../data/verified/general-zero-link-programme-reference-r77.json';
import raw from '../../../data/verified/general-zero-link-programme-reference-r78.json';
import {GeneralZeroLinkProgrammeReference} from '@/components/colleges/general-zero-link-programme-reference';
import {assertIssuerSource,matchGeneralZeroLinkProgrammeReference,validateGeneralZeroLinkProgrammeReference5} from '@/lib/general-zero-link-programme-reference';
afterEach(cleanup);
const profile=(group:typeof raw.institutions[number])=>{
    const i=group.identity;
    return {_id:'profile',slug:group.profileSlug,name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:'Reviewed NIRF 2025 '+group.publicEvidence.sourceNote};
};
describe('fifth independent source-only institution reference cohort',()=>{
    it('pins five further exact source IDs, ten references, disjoint old eighteen and preserves old manifests',()=>{
        expect(validateGeneralZeroLinkProgrammeReference5(raw)).toEqual(raw);
        expect(raw.institutions).toHaveLength(5);
        expect(raw.institutions.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(10);
        const all=[...raw1.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions,...raw.institutions];
        expect(new Set(all.map(g=>g.identity.sourceId)).size).toBe(23);
        expect(new Set(all.map(g=>g.profileSlug)).size).toBe(23);
        expect(all.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(47);
        for(const g of raw.institutions)expect(matchGeneralZeroLinkProgrammeReference(profile(g),0)?.identity.sourceId).toBe(g.identity.sourceId);
        const changed=structuredClone(raw);changed.institutions[0].programmes[0].sources[0].url+='?other=true';
        expect(()=>validateGeneralZeroLinkProgrammeReference5(changed)).toThrow();
    });
    it('requires known zero count and all exact published identity fields',()=>{
        for(const g of raw.institutions){
            const c=profile(g);
            for(const count of [1,null,-1,NaN])expect(matchGeneralZeroLinkProgrammeReference(c,count)).toBeNull();
            for(const change of [{_id:null},{slug:'other'},{name:'Other'},{cityName:'Other'},{stateName:'Other'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{contact:{website:'https://example.org'}},{dataSourceNote:'sample '+c.dataSourceNote},{dataSourceNote:'Unreviewed'},{dataSourceNote:c.dataSourceNote.replace(g.identity.sourceId,'WRONG')}])expect(matchGeneralZeroLinkProgrammeReference({...c,...change},0)).toBeNull();
        }
    });
    it('uses exact full-source historical references and discloses unresolved campus and durations',()=>{
        const {rerender}=render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[0])} view="courses" activeProgrammeCount={0}/>);
        expect(screen.getAllByText('Issuer reference · 2025')).toHaveLength(2);
        expect(screen.getByRole('heading',{name:'B.Sc. (Hons.) Nursing'})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/2025 student admission booklet, page 3/})).toHaveAttribute('href','https://aiimsjodhpur.edu.in/alldocs/studentdocs/STUDENT%20ADMISSION%20BOOKLET%202025%20A4.pdf#page=3');
        rerender(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[1])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getByText(/Specific Raipur campus allocation/)).toBeInTheDocument();
        expect(screen.getByText(/CG PAT merit/)).toBeInTheDocument();
        expect(screen.getByText(/Pre-Engineering Test/)).toBeInTheDocument();
        rerender(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[2])} view="courses" activeProgrammeCount={0}/>);
        expect(screen.getAllByText('Issuer reference · 2024–25')).toHaveLength(2);
        expect(screen.getByText(/limited to SC and ST\(H\)/)).toBeInTheDocument();
        rerender(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[3])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getByText(/duration withheld/)).toBeInTheDocument();
        expect(screen.getByText(/NEET UG via MCC/)).toBeInTheDocument();
        expect(screen.getByText(/NEET PG and MCC/)).toBeInTheDocument();
    });
    it('accepts only the literal Kashmir PDF query for the exact issuer, rejects all alterations',()=>{
        const url=raw.institutions[4].programmes[0].sources[0].url;
        const website=raw.institutions[4].identity.website;
        expect(()=>assertIssuerSource(url,website)).not.toThrow();
        for(const bad of [url.replace('#page=26','#page=27'),url.replace('#page=26',''),url.replace('?FN=admission_brochure_uet2024.pdf',''),url+'#other',url.replace('FN=','fn='),url.replace('FN=','%46N='),url.replace('#page=26','&FN=admission_brochure_uet2024.pdf#page=26'),url.replace('#page=26','&x=1#page=26'),url.replace('https:','http:'),url.replace('skuastkashmir.ac.in','www.skuastkashmir.ac.in'),url.replace('skuastkashmir.ac.in','skuastkashmir.ac.in:443'),url.replace('https://','https://user@'),url.replace('skuastkashmir.ac.in','evil.skuastkashmir.ac.in')])expect(()=>assertIssuerSource(bad,website)).toThrow();
        expect(()=>assertIssuerSource(url,'https://www.skuastjammu.ac.in/')).toThrow();
        render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[4])} view="courses" activeProgrammeCount={0}/>);
        expect(screen.getAllByText('Issuer reference · 2024')).toHaveLength(2);
        expect(screen.getAllByText(/not SKUAST-Jammu/)).toHaveLength(2);
        expect(screen.getAllByRole('link',{name:/2024 issuer brochure, page 26/}).every(link=>link.getAttribute('href')===url)).toBe(true);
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
