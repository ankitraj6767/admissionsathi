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
import raw5 from '../../../data/verified/general-zero-link-programme-reference-r78.json';
import raw from '../../../data/verified/general-zero-link-programme-reference-r79.json';
import {GeneralZeroLinkProgrammeReference} from '@/components/colleges/general-zero-link-programme-reference';
import {assertIssuerSource,matchGeneralZeroLinkProgrammeReference,validateGeneralZeroLinkProgrammeReference6} from '@/lib/general-zero-link-programme-reference';
afterEach(cleanup);
const profile=(group:typeof raw.institutions[number])=>{
    const i=group.identity;
    return {_id:'profile',slug:group.profileSlug,name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:'rankingSource' in i&&i.rankingSource?'Reviewed NIRF 2025 '+group.publicEvidence.sourceNote:group.publicEvidence.sourceNote};
};
describe('sixth independent source-only institution reference cohort',()=>{
    it('pins three further exact source IDs, seven references, disjoint old twenty-three and preserves old manifests',()=>{
        expect(validateGeneralZeroLinkProgrammeReference6(raw)).toEqual(raw);
        expect(raw.institutions).toHaveLength(3);
        expect(raw.institutions.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(7);
        const all=[...raw1.institutions,...raw2.institutions,...raw3.institutions,...raw4.institutions,...raw5.institutions,...raw.institutions];
        expect(new Set(all.map(g=>g.identity.sourceId)).size).toBe(26);
        expect(new Set(all.map(g=>g.profileSlug)).size).toBe(26);
        expect(all.reduce((sum,g)=>sum+g.programmes.length,0)).toBe(54);
        for(const g of raw.institutions)expect(matchGeneralZeroLinkProgrammeReference(profile(g),0)?.identity.sourceId).toBe(g.identity.sourceId);
        const changed=structuredClone(raw);changed.institutions[0].programmes[0].sources[0].url+='?other=true';
        expect(()=>validateGeneralZeroLinkProgrammeReference6(changed)).toThrow();
    });
    it('requires known zero count and all exact published identity fields',()=>{
        for(const g of raw.institutions){
            const c=profile(g);
            for(const count of [1,null,-1,NaN])expect(matchGeneralZeroLinkProgrammeReference(c,count)).toBeNull();
            for(const change of [{_id:null},{slug:'other'},{name:'Other'},{cityName:'Other'},{stateName:'Other'},{ownership:'Other'},{status:'draft'},{isDeleted:true},{contact:{website:'https://example.org'}},{dataSourceNote:'sample '+c.dataSourceNote},{dataSourceNote:'Unreviewed'},{dataSourceNote:c.dataSourceNote.replace(g.identity.sourceId,'WRONG')}])expect(matchGeneralZeroLinkProgrammeReference({...c,...change},0)).toBeNull();
        }
    });
    it('keeps live issuer application cycle distinct from historical report, no campus conflation',()=>{
        render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[0])} view="admissions" activeProgrammeCount={0}/>);
        expect(screen.getByText('Issuer reference · 2027–28')).toBeInTheDocument();
        expect(screen.getAllByText('Issuer reference · 2024–25')).toHaveLength(2);
        expect(screen.getByText(/no Sonepat or SRM AP equivalence inferred/)).toBeInTheDocument();
        expect(screen.getByText(/SRMJEEE 2027/)).toBeInTheDocument();
        expect(screen.getAllByRole('link',{name:/Issuer UGC annual report, page 33/}).every(link=>link.getAttribute('href')==='https://webstor.srmist.edu.in/web_assets/downloads/2026/ugc-annual-report-2024-25.pdf#page=33')).toBe(true);
    });
    it('pins literal Attingal query, rejects changed query, fragment, credentials, host, port',()=>{
        const website=raw.institutions[1].identity.website;
        const url=raw.institutions[1].programmes[0].sources[0].url;
        expect(()=>assertIssuerSource(url,website)).not.toThrow();
        for(const bad of [url.replace('204','205'),url+'&x=1',url+'&page_id=204',url+'#page=1',url.replace('page_id','page%5fid'),url.replace('https:','http:'),url.replace('https://','https://user@'),url.replace('gcatl.ac.in','gcatl.ac.in:443'),url.replace('gcatl.ac.in','www.gcatl.ac.in'),url.replace('gcatl.ac.in','evil.gcatl.ac.in')])expect(()=>assertIssuerSource(bad,website)).toThrow();
        render(<GeneralZeroLinkProgrammeReference college={profile(raw.institutions[1])} view="courses" activeProgrammeCount={0}/>);
        expect(screen.getAllByText(/Undated academic reference/)).toHaveLength(2);
        expect(screen.getAllByRole('link',{name:/Issuer Polymer Chemistry course table/}).every(link=>link.getAttribute('href')===url)).toBe(true);
    });
    it('pins exact issuer migration pair and rejects arbitrary new-domain source or stale marker',()=>{
        const group=raw.institutions[2],website=group.identity.website,url=group.programmes[0].sources[0].url;
        expect(()=>assertIssuerSource(url,website)).not.toThrow();
        expect(()=>assertIssuerSource('https://kazirangauniversity.in/',website)).not.toThrow();
        for(const bad of [url+'/',url+'?x=1',url+'#page=1',url.replace('school/set','school/other'),url.replace('www.kzu.ac.in','kzu.ac.in'),url.replace('www.kzu.ac.in','evil.kzu.ac.in'),url.replace('www.kzu.ac.in','www.kzu.ac.in:443'),url.replace('https://','https://user@'),url.replace('https:','http:')])expect(()=>assertIssuerSource(bad,website)).toThrow();
        expect(()=>assertIssuerSource(url,'https://example.com/')).toThrow();
        render(<GeneralZeroLinkProgrammeReference college={profile(group)} view="courses" activeProgrammeCount={0}/>);
        expect(screen.getAllByRole('link',{name:/New issuer engineering programme list/}).every(link=>link.getAttribute('href')===url)).toBe(true);
        expect(screen.getAllByRole('link',{name:/Old issuer domain migration notice/})).toHaveLength(2);
        expect(matchGeneralZeroLinkProgrammeReference({...profile(group),contact:{website:'https://www.kzu.ac.in/'}},0)).toBeNull();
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
