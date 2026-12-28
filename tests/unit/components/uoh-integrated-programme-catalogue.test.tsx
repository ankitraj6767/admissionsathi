/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw from '../../../data/verified/uoh-integrated-programme-catalogue-2026-27.json';
import pg from '../../../data/verified/uoh-pg-programme-catalogue-2026-27.json';
import {getUohIntegratedProgrammePage,uohIntegratedProgrammeInfo,uohIntegratedProgrammePageHref,validateUohIntegratedProgrammeCatalogue} from '@/lib/uoh-integrated-programme-catalogue';
import UohIntegratedProgrammesPage from '@/app/(public)/official-uoh-integrated-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-uoh-integrated-programmes'}));
afterEach(cleanup);
describe('reviewed historical UoH integrated and other-route programme catalogue',()=>{
    it('pins 18 distinct entry routes and 16 literal CUET-UG rows, with no overlap of existing PG identities or invented codes',()=>{
        expect(validateUohIntegratedProgrammeCatalogue(raw)).toEqual(raw);
        expect(uohIntegratedProgrammeInfo.total).toBe(18);
        expect(new Set(raw.records.map(r=>r.id)).size).toBe(18);
        expect(raw.records.filter(r=>r.admissionRoute==='CUET-UG 2026').map(r=>r.sourceRow)).toEqual(Array.from({length:16},(_,i)=>i+1));
        expect(raw.records.every(r=>r.programmeCode===null&&r.studyMode===null)).toBe(true);
        expect(raw.records.filter(r=>r.durationSemesters===4).map(r=>r.id)).toEqual(['mtech-microelectronics-vlsi-design']);
        expect(raw.records.filter(r=>r.subject==='Biology')).toHaveLength(1);
        expect(raw.records.some(r=>r.subject==='Computer Science and Engineering')).toBe(false);
        const pgKeys=new Set(pg.records.map(r=>r.degree.toLowerCase().replaceAll('.','')+' '+r.subject.toLowerCase()));
        expect(raw.records.some(r=>pgKeys.has(r.degree.toLowerCase().replaceAll('.','')+' '+r.subject.toLowerCase()))).toBe(false);
        const changed=structuredClone(raw);changed.records[0].corePapers[0].code='999';
        expect(()=>validateUohIntegratedProgrammeCatalogue(changed)).toThrow();
    });
    it('bounds the two complete pages and rejects malformed or repeated query values',()=>{
        expect(['1','2'].flatMap(page=>getUohIntegratedProgrammePage(page).records)).toEqual(raw.records);
        expect(['1','2'].map(page=>getUohIntegratedProgrammePage(page).records.length)).toEqual([12,6]);
        for(const invalid of [undefined,'0','3','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getUohIntegratedProgrammePage(invalid).page).toBe(1);
        expect(uohIntegratedProgrammePageHref(2)).toBe('/official-uoh-integrated-programmes?page=2');
    });
    it('distinguishes core vs qualifying papers, alternative Biology/Maths, language exceptions and historical scope',async()=>{
        render(await UohIntegratedProgrammesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 18 source records/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records, current 2027 eligibility/)).toBeInTheDocument();
        expect(screen.getByText(/35 marks for IMA Hindi\/Urdu\/Telugu and 45%/)).toBeInTheDocument();
        const biology=screen.getByRole('heading',{name:'Biology'}).closest('li')!;
        expect(within(biology).getByText('Biology (304) · Mathematics (319) · Chemistry (306) · Physics (322)')).toBeInTheDocument();
        expect(within(biology).getByText('Biology OR Mathematics (higher score if both taken) + Chemistry + Physics')).toBeInTheDocument();
        expect(within(biology).getByText(/Counted once as the entry programme/)).toBeInTheDocument();
        expect(within(biology).getByRole('link',{name:/Prospectus programme evidence, PDF p21/})).toHaveAttribute('href',raw.prospectusUrl+'#page=21');
        const language=screen.getByRole('heading',{name:'Language Sciences'}).closest('li')!;
        expect(within(language).getByText('No separate qualifying paper listed')).toBeInTheDocument();
        expect(within(language).getByText('English + General Aptitude Test')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Historical CUET-UG qualifying rules/})).toHaveAttribute('href',raw.prospectusUrl+'#page=26');
    });
    it('keeps JEE and GATE routes separate from CUET and does not invent paper codes',async()=>{
        render(await UohIntegratedProgrammesPage({searchParams:Promise.resolve({page:'2'})}));
        expect(screen.getByText(/Showing 13–18 of 18 source records/)).toBeInTheDocument();
        const materials=screen.getByRole('heading',{name:'Materials Engineering'}).closest('li')!;
        expect(within(materials).getByText('JEE Main rank + JoSAA/CSAB counselling')).toBeInTheDocument();
        expect(within(materials).getByText('10 semesters')).toBeInTheDocument();
        expect(within(materials).queryByText('Listed core paper(s)')).not.toBeInTheDocument();
        expect(within(materials).getByRole('link',{name:/Prospectus programme evidence, PDF p27/})).toHaveAttribute('href',raw.prospectusUrl+'#page=27');
        const vlsi=screen.getByRole('heading',{name:'Microelectronics & VLSI Design'}).closest('li')!;
        expect(within(vlsi).getByText('Valid GATE score + UoH counselling')).toBeInTheDocument();
        expect(within(vlsi).getByText('4 semesters')).toBeInTheDocument();
        expect(within(vlsi).queryByText('Listed qualifying paper(s)')).not.toBeInTheDocument();
        expect(within(vlsi).getByText(/Not CCMT counselling/)).toBeInTheDocument();
        expect(within(vlsi).getByRole('link',{name:/Prospectus programme evidence, PDF p40/})).toHaveAttribute('href',raw.prospectusUrl+'#page=40');
        expect(within(screen.getByRole('navigation',{name:'UoH programme catalogue pages'})).getByRole('link',{name:'Page 2'})).toHaveAttribute('aria-current','page');
    });
});
