/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw from '../../../data/verified/cup-pg-programme-catalogue-2026-27.json';
import {getCupPgProgrammePage,cupPgProgrammeInfo,cupPgProgrammePageHref,validateCupPgProgrammeCatalogue} from '@/lib/cup-pg-programme-catalogue';
import CupPgProgrammesPage from '@/app/(public)/official-cup-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-cup-pg-programmes'}));
afterEach(cleanup);
describe('Central University of Punjab historical two-year PG catalogue',()=>{
    it('pins 41 exact programme identities and abstains from mixed admissions and unverified paper codes',()=>{
        expect(validateCupPgProgrammeCatalogue(raw)).toEqual(raw);
        expect(cupPgProgrammeInfo.total).toBe(41);
        expect(new Set(raw.records.map(r=>r.id)).size).toBe(41);
        expect(raw.records.map(r=>r.sourceRow)).toEqual(Array.from({length:48},(_,i)=>i+1).filter(n=>![19,20,27,28,30,39,40].includes(n)));
        expect(raw.records.every(r=>r.programmeCode===null&&r.cuetPgPaperCode===null&&r.studyMode===null&&r.durationSemesters===4)).toBe(true);
        expect(raw.records.filter(r=>r.degree==='M.A./M.Sc.')).toHaveLength(1);
        const changed=structuredClone(raw);changed.records[0].sourceRow=99;
        expect(()=>validateCupPgProgrammeCatalogue(changed)).toThrow();
    });
    it('bounds pagination and rejects malformed or duplicate values',()=>{
        expect(['1','2','3','4'].flatMap(page=>getCupPgProgrammePage(page).records)).toEqual(raw.records);
        expect(['1','2','3','4'].map(page=>getCupPgProgrammePage(page).records.length)).toEqual([12,12,12,5]);
        for(const input of [undefined,'0','5','01','2 ','1e0',['2'],['2','3'],999])expect(getCupPgProgrammePage(input).page).toBe(1);
        expect(cupPgProgrammePageHref(4)).toBe('/official-cup-pg-programmes?page=4');
    });
    it('separates grouped Geography eligibility, regulatory relaxation and excluded routes',async()=>{
        render(await CupPgProgrammesPage({searchParams:Promise.resolve({page:'2'})}));
        expect(screen.getByText(/Showing 13–24 of 41 source records/)).toBeInTheDocument();
        expect(screen.getByText(/two M.Tech rows involving CCMT and GATE preference/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records/)).toBeInTheDocument();
        const geography=screen.getByRole('heading',{name:'Geography'}).closest('li')!;
        expect(within(geography).getByText(/arts bachelor’s.*science bachelor’s/)).toBeInTheDocument();
        expect(within(geography).getByText('2 years (4 semesters)')).toBeInTheDocument();
        expect(within(geography).getByText('Not verified in the reviewed table')).toBeInTheDocument();
        const physical=screen.getByRole('heading',{name:'Physical Education'}).closest('li')!;
        expect(within(physical).getByText(/does not specify a numeric relaxation/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Historical CUET merit rule/})).toHaveAttribute('href',raw.prospectusUrl+'#page=12');
    });
    it('preserves historical page continuation and distinct programme-specific thresholds',async()=>{
        render(await CupPgProgrammesPage({searchParams:Promise.resolve({page:'3'})}));
        expect(screen.getByText(/Showing 25–36 of 41 source records/)).toBeInTheDocument();
        const english=screen.getByRole('heading',{name:'English'}).closest('li')!;
        expect(within(english).getByRole('link',{name:'Eligibility continuation, PDF p10 (opens in a new tab)'})).toHaveAttribute('href',raw.prospectusUrl+'#page=10');
        const politics=screen.getByRole('heading',{name:'Political Science'}).closest('li')!;
        expect(within(politics).getByText(/other disciplines: aggregate 55%/)).toBeInTheDocument();
        cleanup();
        render(await CupPgProgrammesPage({searchParams:Promise.resolve({page:'4'})}));
        expect(screen.getByText(/Showing 37–41 of 41 source records/)).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Bharatiya Civilization Studies'})).toBeInTheDocument();
        expect(within(screen.getByRole('navigation',{name:'Central University of Punjab programme catalogue pages'})).getByRole('link',{name:'Page 4'})).toHaveAttribute('aria-current','page');
    });
});
