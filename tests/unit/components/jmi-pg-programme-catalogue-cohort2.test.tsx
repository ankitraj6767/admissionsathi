/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw from '../../../data/verified/jmi-pg-programme-catalogue-2026-27.json';
import raw2 from '../../../data/verified/jmi-pg-programme-catalogue-cohort2-2026-27.json';
import {getJmiPgProgrammePage,jmiPgProgrammeInfo,validateJmiPgProgrammeCatalogue2} from '@/lib/jmi-pg-programme-catalogue';
import JmiPgProgrammesPage from '@/app/(public)/official-jmi-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-jmi-pg-programmes'}));
afterEach(cleanup);
describe('additional exact JMI postgraduate programme codes',()=>{
    it('pins 28 disjoint codes, one literal years-only duration and exact regular/self-financed route exception',()=>{
        expect(validateJmiPgProgrammeCatalogue2(raw2)).toEqual(raw2);
        expect(raw2.prospectusSha256).toBe(raw.prospectusSha256);
        const all=[...raw.records,...raw2.records];
        expect(new Set(all.map(r=>r.code)).size).toBe(67);
        expect(jmiPgProgrammeInfo.total).toBe(67);
        expect(raw2.records.map(r=>r.code)).toEqual(['M32','M39','M40','M41','M42','M43','M44','M93','M94','M50','M79','M61','M62','M63','M64','M66','M72','M67','M68','M82','M88','M56','M55','M83','M84','M53','M59','M86']);
        expect(raw2.records.filter(r=>r.durationYears!==null).map(r=>[r.code,r.durationYears,r.durationSemesters])).toEqual([['M59',2,null]]);
        expect(all.filter(r=>r.cuetPgPaperCode!==null).map(r=>r.code)).toEqual(['M87']);
        expect(raw2.records.find(r=>r.code==='M88')?.additionalSourcePages).toEqual([45]);
        for(const omitted of ['M38','M78','M37','M60','M48','M81'])expect(all.map(r=>r.code)).not.toContain(omitted);
        const mutation=structuredClone(raw2);mutation.records[0].code='M87';
        expect(()=>validateJmiPgProgrammeCatalogue2(mutation)).toThrow();
    });
    it('keeps fine arts common code variants and eligibility differences visible',async()=>{
        render(await JmiPgProgrammesPage({searchParams:Promise.resolve({page:'4'})}));
        const paint=screen.getByRole('heading',{name:'M.F.A. (Painting)'}).closest('li')!;
        expect(within(paint).getByText(/at least 60% marks/)).toBeInTheDocument();
        const applied=screen.getByRole('heading',{name:'M.F.A. (Applied Art)'}).closest('li')!;
        expect(within(applied).getByText('JMI M41')).toBeInTheDocument();
        expect(within(applied).getByText(/at least 55% marks/)).toBeInTheDocument();
        expect(within(applied).getByText(/including evening, are listed under this code/)).toBeInTheDocument();
        expect(within(applied).getByRole('link',{name:/Annexure I eligibility, PDF p90/})).toHaveAttribute('href',raw.prospectusUrl+'#page=90');
    });
    it('uses actual MBA entrance routes and preserves the distinct industry-sponsored exemption',async()=>{
        render(await JmiPgProgrammesPage({searchParams:Promise.resolve({page:'5'})}));
        const healthcare=screen.getByRole('heading',{name:'MBA (Healthcare and Hospital Management)'}).closest('li')!;
        expect(within(healthcare).getByText('JMI entrance test (2026)')).toBeInTheDocument();
        expect(within(healthcare).getByText(/written test 170 marks and GD\/PI\/aptitude assessment 30 marks/)).toBeInTheDocument();
        const pharma=screen.getByRole('heading',{name:'MBA (Pharmaceutical Management)'}).closest('li')!;
        expect(within(pharma).getByText('JMI entrance test (regular/self-financed 2026)')).toBeInTheDocument();
        expect(within(pharma).getByText(/exempts those candidates from the entrance test, requires employer NOC/)).toBeInTheDocument();
        expect(within(pharma).getByRole('link',{name:/Additional historical source, PDF p45/})).toHaveAttribute('href',raw.prospectusUrl+'#page=45');
        expect(within(pharma).queryByText('Historical NTA CUET-PG paper code')).not.toBeInTheDocument();
    });
    it('groups common MBA and law labels, retains literal two-year MPT and exact corrected source table page',async()=>{
        render(await JmiPgProgrammesPage({searchParams:Promise.resolve({page:'6'})}));
        expect(screen.getByText(/Showing 61–67 of 67 source records/)).toBeInTheDocument();
        const exec=screen.getByRole('heading',{name:'M.B.A. (Executive)'}).closest('li')!;
        expect(within(exec).getByText(/three years of post-qualification executive-level/)).toBeInTheDocument();
        const mba=screen.getByRole('heading',{name:'M.B.A. / M.B.A. (International Business) / M.B.A. (Innovation & Entrepreneurship)'}).closest('li')!;
        expect(within(mba).getByText(/counted once as a source code, not three courses/)).toBeInTheDocument();
        const law=screen.getByRole('heading',{name:'LL.M. (Criminal / Corporate / Personal Law)'}).closest('li')!;
        expect(within(law).getByText(/common duration and admission eligibility; counted once/)).toBeInTheDocument();
        const mpt=screen.getByRole('heading',{name:'M.P.T. (Sports Sciences / Musculoskeletal Sciences / Neurosciences / Cardiopulmonary Sciences)'}).closest('li')!;
        expect(within(mpt).getByText('2 years')).toBeInTheDocument();
        expect(within(mpt).queryByText(/4 semesters/)).not.toBeInTheDocument();
        expect(within(mpt).getByRole('link',{name:/Additional historical source, PDF p134/})).toHaveAttribute('href',raw.prospectusUrl+'#page=134');
        expect(getJmiPgProgrammePage('7').page).toBe(1);
    });
});
