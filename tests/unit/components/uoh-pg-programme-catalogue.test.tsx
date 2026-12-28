/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw from '../../../data/verified/uoh-pg-programme-catalogue-2026-27.json';
import {getUohPgProgrammePage,uohPgProgrammeInfo,uohPgProgrammePageHref,validateUohPgProgrammeCatalogue} from '@/lib/uoh-pg-programme-catalogue';
import UohPgProgrammesPage from '@/app/(public)/official-uoh-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-uoh-pg-programmes'}));
afterEach(cleanup);
describe('reviewed UoH historical postgraduate programme catalogue',()=>{
    it('pins 38 exact source row identities and corroborating mapping rows without duplicate institutional references or code inference',()=>{
        expect(validateUohPgProgrammeCatalogue(raw)).toEqual(raw);
        expect(uohPgProgrammeInfo.total).toBe(38);
        expect(new Set(raw.records.map(r=>r.id)).size).toBe(38);
        expect(new Set(raw.records.map(r=>r.sourceRow)).size).toBe(38);
        expect(new Set(raw.records.map(r=>r.mappingRow)).size).toBe(38);
        expect(raw.records.every(r=>r.programmeCode===null&&r.studyMode===null&&r.durationYears===null)).toBe(true);
        for(const omitted of [3,9,29,42])expect(raw.records.map(r=>r.sourceRow)).not.toContain(omitted);
        expect(raw.records.filter(r=>r.durationSemesters===6).map(r=>r.sourceRow)).toEqual([32]);
        expect(raw.records.filter(r=>r.proposedWeightage!==null)).toHaveLength(10);
        expect(raw.records.filter(r=>r.cuetPgPaperCode==='HUQP07').map(r=>r.subject)).toEqual(['PAINTING AND EXPANDED MEDIA','PRINTMAKING AND EXPANDED MEDIA','SCULPTURE AND EXPANDED MEDIA']);
        const changed=structuredClone(raw);changed.records[0].mappingRow=999;
        expect(()=>validateUohPgProgrammeCatalogue(changed)).toThrow();
    });
    it('bounds all pages and rejects malformed/duplicated page input',()=>{
        expect(['1','2','3','4'].flatMap(page=>getUohPgProgrammePage(page).records)).toEqual(raw.records);
        expect(['1','2','3','4'].map(page=>getUohPgProgrammePage(page).records.length)).toEqual([12,12,12,2]);
        for(const invalid of [undefined,'0','5','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getUohPgProgrammePage(invalid).page).toBe(1);
        expect(uohPgProgrammePageHref(4)).toBe('/official-uoh-pg-programmes?page=4');
    });
    it('keeps earlier mapping and full eligibility citations distinct and discloses omitted overlap/uncertainty',async()=>{
        render(await UohPgProgrammesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 38 source records/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records, current 2027 eligibility/)).toBeInTheDocument();
        expect(screen.getByText(/Physics and MBA Business Analytics are not duplicated/)).toBeInTheDocument();
        const maths=screen.getByRole('heading',{name:'MATHEMATICS / APPLIED MATHEMATICS'}).closest('li')!;
        expect(within(maths).getByText('SCQP19')).toBeInTheDocument();
        expect(within(maths).getByText(/counted once/)).toBeInTheDocument();
        expect(within(maths).getByText('Not stated in reviewed table')).toBeInTheDocument();
        expect(within(maths).getByRole('link',{name:/Paper mapping row 39, PDF p10/})).toHaveAttribute('href',raw.mappingUrl+'#page=10');
        expect(within(maths).getByRole('link',{name:/Prospectus programme evidence, PDF p28/})).toHaveAttribute('href',raw.prospectusUrl+'#page=28');
        const neural=screen.getByRole('heading',{name:'NEURAL & COGNITIVE SCIENCES'}).closest('li')!;
        expect(within(neural).getByText(/written test plus interview/)).toBeInTheDocument();
    });
    it('keeps proposed selection weights separate from actual paper, six-semester theatre and shared fine arts papers',async()=>{
        render(await UohPgProgrammesPage({searchParams:Promise.resolve({page:'3'})}));
        const theatre=screen.getByRole('heading',{name:'THEATRE ARTS'}).closest('li')!;
        expect(within(theatre).getByText('6 semesters')).toBeInTheDocument();
        expect(within(theatre).getByText(/Proposed 2026–27 table: CUET 25, descriptive test 25, audition 25, interview 25/)).toBeInTheDocument();
        expect(within(theatre).getByRole('link',{name:/Proposed assessment weightage, PDF p42/})).toHaveAttribute('href',raw.prospectusUrl+'#page=42');
        expect(screen.getAllByText('HUQP07')).toHaveLength(3);
        const artHistory=screen.getByRole('heading',{name:'ART HISTORY & VISUAL STUDIES'}).closest('li')!;
        expect(within(artHistory).queryByText('Historical proposed assessment weightage')).not.toBeInTheDocument();
        cleanup();
        render(await UohPgProgrammesPage({searchParams:Promise.resolve({page:'4'})}));
        expect(screen.getByText(/Showing 37–38 of 38 source records/)).toBeInTheDocument();
        const mba=screen.getByRole('heading',{name:'HEALTH CARE & HOSPITAL MANGEMENT'}).closest('li')!;
        expect(within(mba).getByText('COQP22')).toBeInTheDocument();
        expect(within(mba).getByText(/CUET 60, group discussion 15, personal interview 25/)).toBeInTheDocument();
        expect(within(screen.getByRole('navigation',{name:'UoH programme catalogue pages'})).getByRole('link',{name:'Page 4'})).toHaveAttribute('aria-current','page');
    });
});
