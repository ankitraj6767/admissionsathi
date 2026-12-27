/** @vitest-environment jsdom */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import raw4 from '../../../data/verified/bhu-pg-programme-catalogue-cohort4-2026-27.json';
import raw3 from '../../../data/verified/bhu-pg-programme-catalogue-cohort3-2026-27.json';
import raw2 from '../../../data/verified/bhu-pg-programme-catalogue-cohort2-2026-27.json';
import raw from '../../../data/verified/bhu-pg-programme-catalogue-2026-27.json';
import { getBhuPgProgrammePage, bhuPgPageHref, validateBhuPgProgrammeCatalogue } from '@/lib/bhu-pg-programme-catalogue';
import BhuPgProgrammesPage from '@/app/(public)/official-bhu-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-bhu-pg-programmes'}));
afterEach(cleanup);
describe('reviewed BHU 2026–27 historical programme catalogue',()=>{
    it('pins distinct institution programme codes and literal paper mappings without splitting degree alternatives',()=>{
        expect(validateBhuPgProgrammeCatalogue(raw)).toEqual(raw);
        expect(new Set(raw.records.map(r=>r.code)).size).toBe(33);
        expect(raw.records.filter(r=>r.section.startsWith('3.5.'))).toHaveLength(19);
        expect(raw.records.filter(r=>r.section.startsWith('5.1.'))).toHaveLength(14);
        expect(raw.records.filter(r=>r.title.includes('ARTS/SCIENCE'))).toHaveLength(4);
        expect(raw.records.filter(r=>r.durationYears===3).map(r=>r.code)).toEqual(['PG0491']);
        expect(raw.records.every(r=>r.studyMode===null)).toBe(true);
        expect(raw.records.find(r=>r.code==='PG0471S')?.cuetPgPaperCodes).toEqual(['SCQP09','SCQP19','SCQP27']);
        expect(raw.records.filter(r=>r.cuetPgPaperCodes.includes('SCQP09')).map(r=>r.code)).toEqual(['PG0486','PG0492','PG0471S']);
        const changed=structuredClone(raw);changed.records[0].cuetPgPaperCodes=['SCQP99'];
        expect(()=>validateBhuPgProgrammeCatalogue(changed)).toThrow();
    });
    it('bounds all pages and rejects malformed or multivalued page input',()=>{
        expect(['1','2','3','4','5','6','7','8','9','10'].flatMap(page=>getBhuPgProgrammePage(page).records)).toEqual([...raw.records,...raw2.records,...raw3.records,...raw4.records]);
        expect(['1','2','3','4','5','6','7','8','9','10'].map(page=>getBhuPgProgrammePage(page).records.length)).toEqual([12,12,12,12,12,12,12,12,12,7]);
        for(const invalid of [undefined,'0','11','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getBhuPgProgrammePage(invalid).page).toBe(1);
        expect(bhuPgPageHref(2)).toBe('/official-bhu-pg-programmes?page=2');
    });
    it('renders historical institution and test codes distinctly, mode abstention and source pages',async()=>{
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 115 source records/)).toBeInTheDocument();
        expect(screen.getByText(/Not canonical course records, current 2027 eligibility/)).toBeInTheDocument();
        expect(screen.getByText(/foreign nationals are exempt from CUET-PG/)).toBeInTheDocument();
        expect(screen.getAllByText('Not verified from programme row')).toHaveLength(12);
        const geophysics=screen.getByRole('heading',{name:'MASTER OF SCIENCE TECH. IN GEOPHYSICS'}).closest('li')!;
        expect(within(geophysics).getByText(/3 years \(6 semesters\)/)).toBeInTheDocument();
        expect(within(geophysics).getByText('SCQP15')).toBeInTheDocument();
        const mca=screen.getByRole('heading',{name:'MASTER OF COMPUTER APPLICATION'}).closest('li')!;
        expect(within(mca).getByText('BHU PG0492')).toBeInTheDocument();
        expect(within(mca).getByText('SCQP09')).toBeInTheDocument();
        expect(within(mca).getByRole('link',{name:/Bulletin PDF p43/})).toHaveAttribute('href',raw.prospectusUrl+'#page=43');
    });
    it('retains cross-page programmes, multiple paper codes and additional selection conditions',async()=>{
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'2'})}));
        const cims=screen.getByRole('heading',{name:'MASTER OF SCIENCE IN COMPUTATIONAL SCIENCE AND APPLICATIONS'}).closest('li')!;
        expect(within(cims).getByText('SCQP09 / SCQP19 / SCQP27')).toBeInTheDocument();
        expect(within(cims).getByRole('link',{name:/Bulletin PDF p48/})).toHaveAttribute('href',raw.prospectusUrl+'#page=48');
        expect(within(cims).getByRole('link',{name:/Bulletin PDF p49/})).toHaveAttribute('href',raw.prospectusUrl+'#page=49');
        cleanup();
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'3'})}));
        expect(screen.getByText(/Showing 25–36 of 115 source records/)).toBeInTheDocument();
        expect(screen.getAllByText(/Group discussion and personal interview also specified/)).toHaveLength(2);
        expect(within(screen.getByRole('navigation',{name:'BHU programme catalogue pages'})).getByRole('link',{name:'Page 3'})).toHaveAttribute('aria-current','page');
    });
});
