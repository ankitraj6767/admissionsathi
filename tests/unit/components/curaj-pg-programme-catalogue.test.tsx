/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw from '../../../data/verified/curaj-pg-programme-catalogue-2026-27.json';
import {getCurajPgProgrammePage,curajPgProgrammeInfo,curajPgProgrammePageHref,validateCurajPgProgrammeCatalogue} from '@/lib/curaj-pg-programme-catalogue';
import CurajPgProgrammesPage from '@/app/(public)/official-curaj-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-curaj-pg-programmes'}));
afterEach(cleanup);
describe('reviewed historical CURAJ PG catalogue',()=>{
    it('pins exactly 22 selected source rows, preserving source-only duration and abstention',()=>{
        expect(validateCurajPgProgrammeCatalogue(raw)).toEqual(raw);
        expect(curajPgProgrammeInfo.total).toBe(22);
        expect(raw.records.map(r=>r.sourceRow)).toEqual([1,2,3,4,5,6,7,9,10,12,13,15,16,18,19,21,22,26,27,28,30,31]);
        expect(new Set(raw.records.map(r=>r.id)).size).toBe(22);
        expect(raw.records.every(r=>r.programmeCode===null&&r.studyMode===null&&r.durationYears===2)).toBe(true);
        expect(raw.records.filter(r=>!r.cuetPgPaperCodes.length).map(r=>r.sourceRow)).toEqual([5]);
        expect(raw.records.filter(r=>r.orderedPreference).map(r=>r.sourceRow)).toEqual([3,9]);
        expect(raw.records.filter(r=>r.degree==='M.A./M.Sc.')).toHaveLength(1);
        const changed=structuredClone(raw);changed.records[0].durationPage=99;
        expect(()=>validateCurajPgProgrammeCatalogue(changed)).toThrow();
    });
    it('bounds pagination and rejects malformed or duplicate queries',()=>{
        expect(['1','2'].flatMap(page=>getCurajPgProgrammePage(page).records)).toEqual(raw.records);
        expect(['1','2'].map(page=>getCurajPgProgrammePage(page).records.length)).toEqual([12,10]);
        for(const invalid of [undefined,'0','3','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getCurajPgProgrammePage(invalid).page).toBe(1);
        expect(curajPgProgrammePageHref(2)).toBe('/official-curaj-pg-programmes?page=2');
    });
    it('cites literal departmental duration, retains starred paper order and abstains on malformed Culture mapping',async()=>{
        render(await CurajPgProgrammesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 22 source records/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records, current 2027 eligibility/)).toBeInTheDocument();
        const digital=screen.getByRole('heading',{name:'Digital Society'}).closest('li')!;
        expect(within(digital).getByText('COQP11 · COQP12 · SCQP09 · HUQP18 · HUQP21 · COQP10 · COQP08 · COQP17 · HUQP20 · HUQP06 · SCQP11 · COQP01 · COQP09 · SCQP01')).toBeInTheDocument();
        expect(within(digital).getByText(/merit-list preference order/)).toBeInTheDocument();
        expect(within(digital).getByRole('link',{name:/Department duration evidence, PDF p76/})).toHaveAttribute('href',raw.prospectusUrl+'#page=76');
        const culture=screen.getByRole('heading',{name:'Culture and Media Studies'}).closest('li')!;
        expect(within(culture).getByText('Paper list withheld: malformed issuer sequence')).toBeInTheDocument();
        expect(within(culture).getByRole('link',{name:/Paper mapping row 5, PDF p1/})).toHaveAttribute('href',raw.mappingUrl+'#page=1');
        expect(screen.getAllByText('COQP20')).toHaveLength(2);
        expect(screen.getByRole('link',{name:/Historical entrance routes/})).toHaveAttribute('href',raw.prospectusUrl+'#page=94');
    });
    it('retains cross-page merged-paper citation, exact planning route and page selection',async()=>{
        render(await CurajPgProgrammesPage({searchParams:Promise.resolve({page:'2'})}));
        expect(screen.getByText(/Showing 13–22 of 22 source records/)).toBeInTheDocument();
        const micro=screen.getByRole('heading',{name:'Microbiology'}).closest('li')!;
        expect(within(micro).getByText('SCQP17')).toBeInTheDocument();
        expect(within(micro).getByRole('link',{name:/Merged paper cell begins, PDF p2/})).toHaveAttribute('href',raw.mappingUrl+'#page=2');
        expect(within(micro).getByRole('link',{name:/Paper mapping row 21, PDF p3/})).toHaveAttribute('href',raw.mappingUrl+'#page=3');
        const planning=screen.getByRole('heading',{name:'Master of Planning'}).closest('li')!;
        expect(within(planning).getByText('SCQP04')).toBeInTheDocument();
        expect(within(planning).getByText(/Bachelor’s in Planning.*55%.*60%/)).toBeInTheDocument();
        expect(within(planning).getByRole('link',{name:/Department duration evidence, PDF p23/})).toHaveAttribute('href',raw.prospectusUrl+'#page=23');
        expect(within(screen.getByRole('navigation',{name:'CURAJ programme catalogue pages'})).getByRole('link',{name:'Page 2'})).toHaveAttribute('aria-current','page');
    });
});
