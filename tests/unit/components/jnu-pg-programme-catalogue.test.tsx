/** @vitest-environment jsdom */
import {cleanup,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import raw2 from '../../../data/verified/jnu-pg-programme-catalogue-cohort2-2026-27.json';
import raw from '../../../data/verified/jnu-pg-programme-catalogue-2026-27.json';
import {getJnuPgProgrammePage,jnuPgCatalogueInfo,jnuPgPageHref,validateJnuPgProgrammeCatalogue} from '@/lib/jnu-pg-programme-catalogue';
import JnuPgProgrammesPage from '@/app/(public)/official-jnu-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-jnu-pg-programmes'}));
afterEach(cleanup);
describe('reviewed JNU historical PG programme catalogue',()=>{
    it('pins distinct literal code pairs, source and eight school groups without mode or award inference',()=>{
        expect(validateJnuPgProgrammeCatalogue(raw)).toEqual(raw);
        expect(jnuPgCatalogueInfo.total).toBe(42);
        expect(new Set(raw.records.map(r=>r.code)).size).toBe(31);
        expect(new Set(raw.records.map(r=>r.codeNumber)).size).toBe(31);
        expect(new Set(raw.records.map(r=>r.school)).size).toBe(8);
        expect(raw.records.filter(r=>r.durationYears===null).map(r=>r.code)).toEqual(['HNDM','URDM','HTLM','POLM','DLSM','SANM']);
        expect(raw.records.every(r=>r.studyMode===null)).toBe(true);
        expect(raw.records.filter(r=>r.durationYears===1).map(r=>r.code)).toEqual(['RLSM','RPSM','RCHM','RMAM']);
        expect(raw.records.map(r=>r.code)).not.toContain('PDLT');
        expect(raw.records.find(r=>r.code==='CMSM')?.cuetPgPaperCodes).toEqual(['HUQP09','HUQP18','HUQP02','HUQP04','HUQP06','HUQP07','HUQP08','HUQP10','HUQP16','HUQP13','HUQP20','HUQP21','HUQP22','HUQP24','COQP09','COQP10','COQP17','COQP19','LAQP01','LAQP04']);
        const changed=structuredClone(raw);changed.records[0].codeNumber=999;
        expect(()=>validateJnuPgProgrammeCatalogue(changed)).toThrow();
    });
    it('bounds all pages and rejects arbitrary, malformed or repeated page inputs',()=>{
        expect(['1','2','3','4'].flatMap(page=>getJnuPgProgrammePage(page).records)).toEqual([...raw.records,...raw2.records]);
        expect(['1','2','3','4'].map(page=>getJnuPgProgrammePage(page).records.length)).toEqual([12,12,12,6]);
        for(const invalid of [undefined,'0','5','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getJnuPgProgrammePage(invalid).page).toBe(1);
        expect(jnuPgPageHref(2)).toBe('/official-jnu-pg-programmes?page=2');
    });
    it('distinguishes JNU subject code / NTA paper and retains source duration coordinates',async()=>{
        render(await JnuPgProgrammesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 42 source records/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records, a prediction/)).toBeInTheDocument();
        expect(screen.getByText(/Language School table also restricts applicants/)).toBeInTheDocument();
        const japanese=screen.getByRole('heading',{name:'M.A. in Japanese Studies'}).closest('li')!;
        expect(within(japanese).getByText('JNU JPNM (205)')).toBeInTheDocument();
        expect(within(japanese).getByText('LAQP15')).toBeInTheDocument();
        expect(within(japanese).getByText('2 years · 4 semesters')).toBeInTheDocument();
        expect(within(japanese).getByRole('link',{name:/Duration source, PDF p12/})).toHaveAttribute('href',raw.prospectusUrl+'#page=12');
        const hindi=screen.getByRole('heading',{name:'M.A. in Hindi'}).closest('li')!;
        expect(within(hindi).getByText('4 semesters')).toBeInTheDocument();
        expect(within(hindi).queryByText(/2 years/)).not.toBeInTheDocument();
    });
    it('keeps research awards distinct and paper alternatives together for media and technology',async()=>{
        render(await JnuPgProgrammesPage({searchParams:Promise.resolve({page:'2'})}));
        const research=screen.getByRole('heading',{name:'M.Sc. (Research) in Life Sciences'}).closest('li')!;
        expect(within(research).getByText('JNU RLSM (243)')).toBeInTheDocument();
        expect(within(research).getByText('1 year')).toBeInTheDocument();
        const media=screen.getByRole('heading',{name:'M.A. in Media Studies (Two Year)'}).closest('li')!;
        expect(within(media).getByText(/HUQP09 \/ HUQP18.*LAQP01 \/ LAQP04/)).toBeInTheDocument();
        expect(within(media).getByRole('link',{name:/Subject code and eligibility, PDF p26/})).toHaveAttribute('href',raw.prospectusUrl+'#page=26');
        expect(screen.getByRole('heading',{name:'M.Tech. in Data Science'})).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'M.Tech. in Computer Science and Technology'})).toBeInTheDocument();
        expect(screen.getAllByText('MTQP04')).toHaveLength(2);
        cleanup();
        render(await JnuPgProgrammesPage({searchParams:Promise.resolve({page:'3'})}));
        expect(screen.getByText(/Showing 25–36 of 42 source records/)).toBeInTheDocument();
        expect(screen.getAllByText('Not verified for this programme reference')).toHaveLength(12);
        expect(within(screen.getByRole('navigation',{name:'JNU programme catalogue pages'})).getByRole('link',{name:'Page 3'})).toHaveAttribute('aria-current','page');
    });
});
