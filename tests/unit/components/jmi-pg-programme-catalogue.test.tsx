/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw2 from '../../../data/verified/jmi-pg-programme-catalogue-cohort2-2026-27.json';
import raw from '../../../data/verified/jmi-pg-programme-catalogue-2026-27.json';
import {getJmiPgProgrammePage,jmiPgProgrammeInfo,jmiPgProgrammePageHref,validateJmiPgProgrammeCatalogue} from '@/lib/jmi-pg-programme-catalogue';
import JmiPgProgrammesPage from '@/app/(public)/official-jmi-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-jmi-pg-programmes'}));
afterEach(cleanup);
describe('reviewed JMI historical postgraduate programme catalogue',()=>{
    it('pins 39 distinct exact codes and explicitly separates single CUET route from institution test',()=>{
        expect(validateJmiPgProgrammeCatalogue(raw)).toEqual(raw);
        expect(jmiPgProgrammeInfo.total).toBe(67);
        expect(new Set(raw.records.map(r=>r.code)).size).toBe(39);
        expect(raw.records.filter(r=>r.admissionRoute==='JMI entrance test (2026)')).toHaveLength(38);
        expect(raw.records.filter(r=>r.cuetPgPaperCode!==null).map(r=>[r.code,r.cuetPgPaperCode])).toEqual([['M87','LAQP20']]);
        expect(raw.records.filter(r=>r.durationSemesters===2).map(r=>r.code)).toEqual(['M71']);
        expect(raw.records.every(r=>r.durationYears===null&&r.studyMode===null)).toBe(true);
        expect(raw.records.filter(r=>r.selfFinanced)).toHaveLength(10);
        for(const omitted of ['M16','M27','M33','M31','M54','M76'])expect(raw.records.map(r=>r.code)).not.toContain(omitted);
        const altered=structuredClone(raw);altered.records[0].code='M99';
        expect(()=>validateJmiPgProgrammeCatalogue(altered)).toThrow();
    });
    it('bounds all pages and rejects arbitrary repeated or malformed page input',()=>{
        expect(['1','2','3','4','5','6'].flatMap(page=>getJmiPgProgrammePage(page).records)).toEqual([...raw.records,...raw2.records]);
        expect(['1','2','3','4','5','6'].map(page=>getJmiPgProgrammePage(page).records.length)).toEqual([12,12,12,12,12,7]);
        for(const invalid of [undefined,'0','7','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getJmiPgProgrammePage(invalid).page).toBe(1);
        expect(jmiPgProgrammePageHref(4)).toBe('/official-jmi-pg-programmes?page=4');
    });
    it('keeps JMI entry route not paper and eligibility distinct, including historical sociology NEP and old grades',async()=>{
        render(await JmiPgProgrammesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 67 source records/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records, current 2027 eligibility/)).toBeInTheDocument();
        const arabic=screen.getByRole('heading',{name:'M.A. (Arabic)'}).closest('li')!;
        expect(within(arabic).getByText('JMI M01')).toBeInTheDocument();
        expect(within(arabic).getByText('JMI entrance test (2026)')).toBeInTheDocument();
        expect(within(arabic).queryByText('Historical NTA CUET-PG paper code')).not.toBeInTheDocument();
        expect(within(arabic).getByRole('link',{name:/Annexure I eligibility, PDF p76/})).toHaveAttribute('href',raw.prospectusUrl+'#page=76');
        const sociology=screen.getByRole('heading',{name:'M.A. (Sociology)'}).closest('li')!;
        expect(within(sociology).getByText(/do not convert CGPA into marks/)).toBeInTheDocument();
        expect(within(sociology).getByText(/interview\/group discussion stage/)).toBeInTheDocument();
    });
    it('groups specializations/alternate awards, explicit historical self-financing and two-semester library scope',async()=>{
        render(await JmiPgProgrammesPage({searchParams:Promise.resolve({page:'3'})}));
        const chem=screen.getByRole('heading',{name:'M.Sc. (Chemistry: Materials / Inorganic / Organic / Physical)'}).closest('li')!;
        expect(within(chem).getByText(/counted once, not four distinct codes/)).toBeInTheDocument();
        const geography=screen.getByRole('heading',{name:'M.A./M.Sc. (Geography)'}).closest('li')!;
        expect(within(geography).getByText(/alternate master’s award labels/)).toBeInTheDocument();
        const library=screen.getByRole('heading',{name:'M.Lib.I.Sc. (Master of Library & Information Science)'}).closest('li')!;
        expect(within(library).getByText('2 semesters')).toBeInTheDocument();
        expect(within(library).getByText('Self-financed (original prospectus)')).toBeInTheDocument();
    });
    it('retains exact CUET Korean route, banking selection and explicit bounded page',async()=>{
        render(await JmiPgProgrammesPage({searchParams:Promise.resolve({page:'4'})}));
        expect(screen.getByText(/Showing 37–48 of 67 source records/)).toBeInTheDocument();
        const korean=screen.getByRole('heading',{name:'Master of Arts in Korean Language & Literature'}).closest('li')!;
        expect(within(korean).getByText('JMI M87')).toBeInTheDocument();
        expect(within(korean).getByText('CUET-PG 2026')).toBeInTheDocument();
        expect(within(korean).getByText('LAQP20')).toBeInTheDocument();
        expect(within(korean).getByRole('link',{name:/CUET admission and paper, PDF p150/})).toHaveAttribute('href',raw.prospectusUrl+'#page=150');
        expect(screen.getByText(/written test 80% plus interview\/group discussion 20%/)).toBeInTheDocument();
        expect(within(screen.getByRole('navigation',{name:'JMI programme catalogue pages'})).getByRole('link',{name:'Page 4'})).toHaveAttribute('aria-current','page');
    });
});
