/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw from '../../../data/verified/cuk-one-year-pg-programme-catalogue-2026-27.json';
import {getCukOneYearPgPage,cukOneYearPgInfo,cukOneYearPgPageHref,validateCukOneYearPgCatalogue} from '@/lib/cuk-one-year-pg-programme-catalogue';
import CukOneYearPgProgrammesPage from '@/app/(public)/official-cuk-one-year-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-cuk-one-year-pg-programmes'}));
afterEach(cleanup);
describe('Central University of Karnataka historical one-year PG catalogue',()=>{
    it('pins 14 exact printed identifiers, not the general programme table or missing degree',()=>{
        expect(validateCukOneYearPgCatalogue(raw)).toEqual(raw);
        expect(cukOneYearPgInfo.total).toBe(14);
        expect(new Set(raw.records.map(r=>r.id)).size).toBe(14);
        expect(raw.records.map(r=>r.sourceRow)).toEqual([1,2,3,4,6,7,8,9,10,11,12,13,14,15]);
        expect(raw.records.every(r=>r.durationYears===1&&r.durationSemesters===null&&r.cuetPgPaperCode===null&&r.programmeEligibility===null&&r.studyMode===null)).toBe(true);
        expect(raw.records.every(r=>r.qualifyingExam==='CUET (PG)-2026')).toBe(true);
        const changed=structuredClone(raw);changed.records[0].sourceRow=5;
        expect(()=>validateCukOneYearPgCatalogue(changed)).toThrow();
    });
    it('bounds exact pagination',()=>{
        expect(['1','2'].flatMap(page=>getCukOneYearPgPage(page).records)).toEqual(raw.records);
        expect(['1','2'].map(page=>getCukOneYearPgPage(page).records.length)).toEqual([7,7]);
        for(const invalid of [undefined,'0','3','01','2 ','1e0',['2'],['2','3'],999])expect(getCukOneYearPgPage(invalid).page).toBe(1);
        expect(cukOneYearPgPageHref(2)).toBe('/official-cuk-one-year-pg-programmes?page=2');
    });
    it('discloses registration-only scope and exact source, not new eligibility',async()=>{
        render(await CukOneYearPgProgrammesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–7 of 14 source records/)).toBeInTheDocument();
        expect(screen.getByText(/Geography row 5 lacks a degree label/)).toBeInTheDocument();
        expect(screen.getByText(/registration-route evidence only/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records/)).toBeInTheDocument();
        const math=screen.getByRole('heading',{name:'M.Sc. Mathematics (One Year)'}).closest('li')!;
        expect(within(math).getByText('1 year')).toBeInTheDocument();
        expect(within(math).getByText('CUET (PG)-2026')).toBeInTheDocument();
        expect(within(math).getByText('Not established from this registration notice')).toBeInTheDocument();
        expect(within(math).getByRole('link',{name:'Official one-year programme reference, PDF p2 (opens in a new tab)'})).toHaveAttribute('href',raw.noticeUrl+'#page=2');
    });
    it('preserves M.Com and MSW literal labels without inferred subject or two-year duration',async()=>{
        render(await CukOneYearPgProgrammesPage({searchParams:Promise.resolve({page:'2'})}));
        expect(screen.getByText(/Showing 8–14 of 14 source records/)).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'M.Com (One Year)'})).toBeInTheDocument();
        const msw=screen.getByRole('heading',{name:'MSW (One Year)'}).closest('li')!;
        expect(within(msw).getByRole('link',{name:'Official one-year programme reference, PDF p3 (opens in a new tab)'})).toHaveAttribute('href',raw.noticeUrl+'#page=3');
        expect(within(screen.getByRole('navigation',{name:'Central University of Karnataka programme catalogue pages'})).getByRole('link',{name:'Page 2'})).toHaveAttribute('aria-current','page');
    });
});
