/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw from '../../../data/verified/du-pg-programme-catalogue-2026-27.json';
import raw2 from '../../../data/verified/du-pg-programme-catalogue-cohort2-2026-27.json';
import {getDuPgProgrammePage,duPgProgrammeInfo,validateDuPgProgrammeCatalogue2} from '@/lib/du-pg-programme-catalogue';
import DuPgProgrammesPage from '@/app/(public)/official-du-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-du-pg-programmes'}));
afterEach(cleanup);
describe('additional exact DU two-year PG programme references',()=>{
    it('pins 34 disjoint programme titles, no generated institutional codes and withholds ambiguous or withdrawn fields',()=>{
        expect(validateDuPgProgrammeCatalogue2(raw2)).toEqual(raw2);
        expect(raw2.prospectusSha256).toBe(raw.prospectusSha256);
        expect(raw2.mptAdmissionNotice.issuedOn).toBe('2026-05-14');
        const combined=[...raw.records,...raw2.records];
        expect(new Set(combined.map(r=>r.id)).size).toBe(69);
        expect(new Set(combined.map(r=>r.title)).size).toBe(69);
        expect(duPgProgrammeInfo.total).toBe(69);
        expect(raw2.records.filter(r=>r.faculty==='Faculty of Science')).toHaveLength(14);
        expect(raw2.records.filter(r=>r.programmeSpecificEligibility.C2===null)).toHaveLength(11);
        expect(raw2.records.every(r=>r.studyMode===null&&r.programmeCode===null&&r.durationYears===2)).toBe(true);
        expect(raw2.records.filter(r=>r.cuetPgPaperCodes.includes('HUQP11')).length).toBe(5);
        for(const withheld of ['MASTER OF PHYSIOTHERAPY','LL.B.','M.Sc. PLANT MOLECULAR BIOLOGY & BIOTECHNOLOGY','M.Sc. RESPIRATORY THERAPY','MASTER OF OPERATIONAL RESEARCH','M.Tech. MICROWAVES AND COMMUNICATION'])
            expect(combined.map(r=>r.title)).not.toContain(withheld);
        const altered=structuredClone(raw2);altered.records[0].cuetPgPaperCodes=['HUQP99'];
        expect(()=>validateDuPgProgrammeCatalogue2(altered)).toThrow();
    });
    it('keeps separate MA/MSc environmental programmes and home science paper without degree duplication',async()=>{
        render(await DuPgProgrammesPage({searchParams:Promise.resolve({page:'4'})}));
        expect(screen.getByText(/Showing 37–48 of 69 source records/)).toBeInTheDocument();
        expect(screen.getByText(/not because the programme itself ended/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/14 May 2026 MPT admission-route notice/})).toHaveAttribute('href',raw2.mptAdmissionNotice.url);
        const ma=screen.getByRole('heading',{name:'M.A. ENVIRONMENTAL STUDIES'}).closest('li')!;
        const msc=screen.getByRole('heading',{name:'M.Sc. ENVIRONMENTAL SCIENCES'}).closest('li')!;
        expect(within(ma).getByText('SCQP11 / COQP02')).toBeInTheDocument();
        expect(within(msc).getByText('SCQP11')).toBeInTheDocument();
        const food=screen.getByRole('heading',{name:'M.Sc. FOOD AND NUTRITION'}).closest('li')!;
        expect(within(food).getByText(/Nutritional Biochemistry compulsory/)).toBeInTheDocument();
        expect(within(food).getByRole('link',{name:/Eligibility and paper table, PDF p49/})).toHaveAttribute('href',raw.prospectusUrl+'#page=49');
        expect(screen.getAllByText('HUQP11')).toHaveLength(5);
    });
    it('retains exact DU qualification scopes, alternate paper routes and title discrepancy notes',async()=>{
        render(await DuPgProgrammesPage({searchParams:Promise.resolve({page:'5'})}));
        const maths=screen.getByRole('heading',{name:'M.Sc. MATHEMATICS'}).closest('li')!;
        expect(within(maths).getByText('SCQP19')).toBeInTheDocument();
        expect(within(maths).getByText(/Only the listed M.Sc. title is counted here/)).toBeInTheDocument();
        const genetics=screen.getByRole('heading',{name:'M.Sc. GENETICS'}).closest('li')!;
        expect(within(genetics).getByText('SCQP05 / SCQP17')).toBeInTheDocument();
        const sports=screen.getByRole('heading',{name:'MASTER OF PHYSICAL EDUCATION (M.P.Ed.)'}).closest('li')!;
        expect(within(sports).getByText(/Sports Proficiency Test 50%/)).toBeInTheDocument();
        expect(within(sports).getByText(/shortlist paragraph refers to B.P.Ed./)).toBeInTheDocument();
    });
    it('keeps LL.M. two-year scope, historical music selection and MFA specialization-paper mapping',async()=>{
        render(await DuPgProgrammesPage({searchParams:Promise.resolve({page:'6'})}));
        expect(screen.getByText(/Showing 61–69 of 69 source records/)).toBeInTheDocument();
        const law=screen.getByRole('heading',{name:'LL.M.'}).closest('li')!;
        expect(within(law).getByText(/explicitly listed two-year LL.M. route/)).toBeInTheDocument();
        expect(within(law).getByText('COQP14')).toBeInTheDocument();
        expect(screen.getAllByText(/department audition 50%/)).toHaveLength(3);
        const mfa=screen.getByRole('heading',{name:'MASTER OF FINE ART (MFA)'}).closest('li')!;
        for(const mapping of ['HUQP03 · Applied Art','HUQP07 · Print Making and Visual Communication','HUQP15 · Painting','HUQP17 · Sculpture (Plastic Art)'])
            expect(within(mfa).getByText(mapping)).toBeInTheDocument();
        expect(within(mfa).getByText(/practical test 50%/)).toBeInTheDocument();
        expect(within(mfa).getByRole('link',{name:/Eligibility and paper table, PDF p83/})).toHaveAttribute('href',raw.prospectusUrl+'#page=83');
        expect(getDuPgProgrammePage('7').page).toBe(1);
    });
});
