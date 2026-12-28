/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw from '../../../data/verified/sikkim-pg-programme-catalogue-2026-27.json';
import {getSikkimPgProgrammePage,sikkimPgProgrammeInfo,sikkimPgProgrammePageHref,validateSikkimPgProgrammeCatalogue} from '@/lib/sikkim-pg-programme-catalogue';
import SikkimPgProgrammesPage from '@/app/(public)/official-sikkim-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-sikkim-pg-programmes'}));
afterEach(cleanup);
describe('Sikkim University historical four-semester postgraduate catalogue',()=>{
    it('pins 34 selected exact source coordinates and withholds ambiguous or already reviewed rows',()=>{
        expect(validateSikkimPgProgrammeCatalogue(raw)).toEqual(raw);
        expect(sikkimPgProgrammeInfo.total).toBe(34);
        expect(new Set(raw.records.map(r=>r.id)).size).toBe(34);
        expect(new Set(raw.records.map(r=>r.sourcePage+':'+r.sourcePageRow)).size).toBe(34);
        expect(raw.records.every(r=>r.programmeCode===null&&r.cuetPgPaperCode===null&&r.studyMode===null&&r.durationSemesters===4)).toBe(true);
        expect(raw.records.map(r=>r.degree)).not.toContain('MPA');
        expect(raw.records.map(r=>r.degree)).not.toContain('M.Ed');
        expect(raw.records.filter(r=>r.degree.includes('/'))).toHaveLength(3);
        expect(raw.records.filter(r=>r.department==='Geology').map(r=>r.subject)).toEqual(['Geology','Environmental Science']);
        expect(raw.records.filter(r=>r.additionalSelection!==null).map(r=>r.degree)).toEqual(['MBA']);
        const changed=structuredClone(raw);changed.records[0].sourcePageRow=999;
        expect(()=>validateSikkimPgProgrammeCatalogue(changed)).toThrow();
    });
    it('bounds pagination and rejects malformed or repeated query values',()=>{
        expect(['1','2','3'].flatMap(page=>getSikkimPgProgrammePage(page).records)).toEqual(raw.records);
        expect(['1','2','3'].map(page=>getSikkimPgProgrammePage(page).records.length)).toEqual([12,12,10]);
        for(const invalid of [undefined,'0','4','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getSikkimPgProgrammePage(invalid).page).toBe(1);
        expect(sikkimPgProgrammePageHref(3)).toBe('/official-sikkim-pg-programmes?page=3');
    });
    it('cites source rows and separately scoped NEP remarks; no invented paper codes or grouped award duplication',async()=>{
        render(await SikkimPgProgrammesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 34 source records/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records, current 2027 eligibility/)).toBeInTheDocument();
        expect(screen.getByText(/120-credit graduates eligible for two-year PG and 160-credit/)).toBeInTheDocument();
        const anthropology=screen.getByRole('heading',{name:'Anthropology'}).closest('li')!;
        expect(within(anthropology).getByText(/Grouped MA\/M.Sc. source row counted once/)).toBeInTheDocument();
        expect(within(anthropology).getByText('4 semesters')).toBeInTheDocument();
        expect(within(anthropology).getByRole('link',{name:/Prospectus programme evidence, PDF p20/})).toHaveAttribute('href',raw.prospectusUrl+'#page=20');
        expect(screen.getByRole('link',{name:/Historical CUET registration and counselling/})).toHaveAttribute('href',raw.prospectusUrl+'#page=17');
        const mca=screen.getByRole('heading',{name:'Computer Applications'}).closest('li')!;
        expect(within(mca).getByText(/one-year bridge course/)).toBeInTheDocument();
    });
    it('retains separate Geology/Environmental Science and exact MBA selection evidence',async()=>{
        render(await SikkimPgProgrammesPage({searchParams:Promise.resolve({page:'2'})}));
        expect(screen.getByText(/Showing 13–24 of 34 source records/)).toBeInTheDocument();
        const env=screen.getByRole('heading',{name:'Environmental Science'}).closest('li')!;
        expect(within(env).getByText(/Separate M.Sc subject under Geology/)).toBeInTheDocument();
        const mba=screen.getByRole('heading',{name:'Management'}).closest('li')!;
        expect(within(mba).getByText(/group discussion \(20%\) and personal interview \(10%\).*does not state an explicit residual CUET weight/)).toBeInTheDocument();
        expect(within(mba).getByRole('link',{name:/Prospectus programme evidence, PDF p22/})).toHaveAttribute('href',raw.prospectusUrl+'#page=22');
        cleanup();
        render(await SikkimPgProgrammesPage({searchParams:Promise.resolve({page:'3'})}));
        expect(screen.getByText(/Showing 25–34 of 34 source records/)).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Buddhist Studies'})).toBeInTheDocument();
        expect(within(screen.getByRole('navigation',{name:'Sikkim University programme catalogue pages'})).getByRole('link',{name:'Page 3'})).toHaveAttribute('aria-current','page');
    });
});
