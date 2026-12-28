/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw from '../../../data/verified/jammu-pg-programme-catalogue-2026-27.json';
import {getJammuPgProgrammePage,jammuPgProgrammeInfo,jammuPgProgrammePageHref,validateJammuPgProgrammeCatalogue} from '@/lib/jammu-pg-programme-catalogue';
import JammuPgProgrammesPage from '@/app/(public)/official-jammu-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-jammu-pg-programmes'}));
afterEach(cleanup);
describe('University of Jammu historical two-year PG catalogue',()=>{
    it('pins exact institution, programme rows, paper codes and separately scoped eligibility',()=>{
        expect(validateJammuPgProgrammeCatalogue(raw)).toEqual(raw);
        expect(jammuPgProgrammeInfo.institution).toBe('University of Jammu');
        expect(jammuPgProgrammeInfo.total).toBe(33);
        expect(new Set(raw.records.map(r=>r.id)).size).toBe(33);
        expect(raw.records.map(r=>r.sourceRow)).toEqual([1,2,3,4,5,6,7,8,10,11,12,13,14,19,20,21,22,23,24,25,28,29,30,31,32,33,34,35,36,38,40,42,43]);
        expect(raw.records.every(r=>r.programmeCode===null&&r.studyMode===null&&r.durationYears===2)).toBe(true);
        expect(raw.records.find(r=>r.sourceRow===42)?.eligibilityReference).toContain('55% aggregate');
        const changed=structuredClone(raw);changed.records[0].cuetPgPaperCode='XXQP00';
        expect(()=>validateJammuPgProgrammeCatalogue(changed)).toThrow();
    });
    it('bounds pagination and rejects malformed or duplicate parameters',()=>{
        expect(['1','2','3'].flatMap(page=>getJammuPgProgrammePage(page).records)).toEqual(raw.records);
        expect(['1','2','3'].map(page=>getJammuPgProgrammePage(page).records.length)).toEqual([12,12,9]);
        for(const invalid of [undefined,'0','4','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getJammuPgProgrammePage(invalid).page).toBe(1);
        expect(jammuPgProgrammePageHref(3)).toBe('/official-jammu-pg-programmes?page=3');
    });
    it('shows distinct historic order, paper and vacancy evidence rather than implying admission',async()=>{
        render(await JammuPgProgrammesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 33 source records/)).toBeInTheDocument();
        expect(screen.getByText(/not Central University of Jammu/)).toBeInTheDocument();
        expect(screen.getByText(/70% academic and 30% JUET-PG/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records/)).toBeInTheDocument();
        const chemistry=screen.getByRole('heading',{name:'Chemistry'}).closest('li')!;
        expect(within(chemistry).getByText('SCQP08')).toBeInTheDocument();
        expect(within(chemistry).getByText('2 years')).toBeInTheDocument();
        expect(within(chemistry).getByText(/24 credits as minor in Chemistry/)).toBeInTheDocument();
        expect(within(chemistry).getByRole('link',{name:/Prospectus programme eligibility, PDF p30/})).toHaveAttribute('href',raw.prospectusUrl+'#page=30');
        expect(screen.getByRole('link',{name:/Historical four admission preferences/})).toHaveAttribute('href',raw.prospectusUrl+'#page=14');
    });
    it('shows law-specific threshold, distinct integrated library entry and M.Ed',async()=>{
        render(await JammuPgProgrammesPage({searchParams:Promise.resolve({page:'3'})}));
        expect(screen.getByText(/Showing 25–33 of 33 source records/)).toBeInTheDocument();
        const law=screen.getByRole('heading',{name:'Law'}).closest('li')!;
        expect(within(law).getByText(/55% aggregate marks\/credits \(50% SC\/ST\)/)).toBeInTheDocument();
        expect(within(law).getByText('COQP14')).toBeInTheDocument();
        const library=screen.getByRole('heading',{name:'Library Sciences'}).closest('li')!;
        expect(within(library).getByText(/distinct from the one-year standalone/)).toBeInTheDocument();
        expect(within(screen.getByRole('navigation',{name:'University of Jammu programme catalogue pages'})).getByRole('link',{name:'Page 3'})).toHaveAttribute('aria-current','page');
    });
});
