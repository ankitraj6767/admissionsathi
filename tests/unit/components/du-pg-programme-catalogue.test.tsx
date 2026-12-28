/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw2 from '../../../data/verified/du-pg-programme-catalogue-cohort2-2026-27.json';
import raw from '../../../data/verified/du-pg-programme-catalogue-2026-27.json';
import {getDuPgProgrammePage,duPgProgrammeInfo,duPgProgrammePageHref,validateDuPgProgrammeCatalogue} from '@/lib/du-pg-programme-catalogue';
import DuPgProgrammesPage from '@/app/(public)/official-du-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-du-pg-programmes'}));
afterEach(cleanup);
describe('reviewed DU historical two-year PG programme catalogue',()=>{
    it('pins 35 distinct exact titles, 32 distinct paper codes and 10 C2 abstentions without institution-code inference',()=>{
        expect(validateDuPgProgrammeCatalogue(raw)).toEqual(raw);
        expect(duPgProgrammeInfo.total).toBe(69);
        expect(new Set(raw.records.map(r=>r.title)).size).toBe(35);
        expect(raw.records.filter(r=>r.faculty==='Faculty of Arts')).toHaveLength(22);
        expect(raw.records.filter(r=>r.faculty==='Faculty of Social Science')).toHaveLength(13);
        expect(new Set(raw.records.map(r=>r.cuetPgPaperCode)).size).toBe(32);
        expect(raw.records.filter(r=>r.programmeSpecificEligibility.C2===null)).toHaveLength(10);
        expect(raw.records.every(r=>r.studyMode===null&&r.programmeCode===null&&r.durationYears===2&&r.durationSemesters===null)).toBe(true);
        expect(raw.records.filter(r=>r.cuetPgPaperCode==='HUQP20').map(r=>r.title)).toEqual(['M.A. APPLIED PSYCHOLOGY','M.A. PSYCHOLOGY']);
        expect(raw.records.filter(r=>r.cuetPgPaperCode==='LAQP01').map(r=>r.title)).toEqual(['M.A. COMPARATIVE INDIAN LITERATURE','M.A. ENGLISH']);
        expect(raw.records.filter(r=>r.cuetPgPaperCode==='COQP11').map(r=>r.title)).toEqual(['M.A. AFRICAN STUDIES','M.A. EAST ASIAN STUDIES']);
        const altered=structuredClone(raw);altered.records[0].cuetPgPaperCode='LAQP99';
        expect(()=>validateDuPgProgrammeCatalogue(altered)).toThrow();
    });
    it('bounds pages and rejects malformed, duplicated or out-of-range page inputs',()=>{
        expect(['1','2','3','4','5','6'].flatMap(page=>getDuPgProgrammePage(page).records)).toEqual([...raw.records,...raw2.records]);
        expect(['1','2','3','4','5','6'].map(page=>getDuPgProgrammePage(page).records.length)).toEqual([12,12,12,12,12,9]);
        for(const invalid of [undefined,'0','7','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getDuPgProgrammePage(invalid).page).toBe(1);
        expect(duPgProgrammePageHref(2)).toBe('/official-du-pg-programmes?page=2');
    });
    it('renders exact programme-specific C1/C2 routes separately from reservation and preserves page continuations',async()=>{
        render(await DuPgProgrammesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 69 source records/)).toBeInTheDocument();
        expect(screen.getByText(/eligibility pathways, not reservation categories/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records, current 2027 eligibility/)).toBeInTheDocument();
        const arabic=screen.getByRole('heading',{name:'M.A. ARABIC'}).closest('li')!;
        expect(within(arabic).getByText('LAQP05')).toBeInTheDocument();
        expect(within(arabic).getByText(/at least 8 credits.*Arabic/)).toBeInTheDocument();
        const buddhist=screen.getByRole('heading',{name:'M.A. BUDDHIST STUDIES'}).closest('li')!;
        expect(within(buddhist).getByText('Not listed for this programme in the reviewed table')).toBeInTheDocument();
        const italian=screen.getByRole('heading',{name:'M.A. ITALIAN STUDIES'}).closest('li')!;
        expect(within(italian).getByText('LAQP41')).toBeInTheDocument();
        expect(within(italian).getByText(/B2-level Italian/)).toBeInTheDocument();
        for(const page of [26,27])expect(within(italian).getByRole('link',{name:new RegExp('Eligibility and paper table, PDF p'+page+' ')})).toHaveAttribute('href',raw.prospectusUrl+'#page='+page);
    });
    it('keeps shared paper degrees distinct and economics and language-specific conditions exact',async()=>{
        render(await DuPgProgrammesPage({searchParams:Promise.resolve({page:'2'})}));
        expect(screen.getAllByText('HUQP20')).toHaveLength(2);
        expect(screen.getAllByText('COQP11')).toHaveLength(2);
        cleanup();
        render(await DuPgProgrammesPage({searchParams:Promise.resolve({page:'3'})}));
        expect(screen.getByText(/Showing 25–36 of 69 source records/)).toBeInTheDocument();
        const economics=screen.getByRole('heading',{name:'M.A. ECONOMICS'}).closest('li')!;
        expect(within(economics).getByText('COQP10')).toBeInTheDocument();
        expect(within(economics).getByText(/Mathematics in Class XII or at least 4 Mathematics credits/)).toBeInTheDocument();
        const chinese=screen.getByRole('heading',{name:'M.A. CHINESE'}).closest('li')!;
        expect(within(chinese).getByText('LAQP09')).toBeInTheDocument();
        expect(within(chinese).getByText(/Chinese postgraduate intensive advanced diploma/)).toBeInTheDocument();
        expect(screen.getAllByText('Not stated in reviewed table')).toHaveLength(12);
        expect(screen.getAllByText('Not verified from programme reference')).toHaveLength(12);
        expect(within(screen.getByRole('navigation',{name:'DU programme catalogue pages'})).getByRole('link',{name:'Page 3'})).toHaveAttribute('aria-current','page');
    });
});
