/** @vitest-environment jsdom */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import raw from '../../../data/verified/bhu-pg-programme-catalogue-2026-27.json';
import raw2 from '../../../data/verified/bhu-pg-programme-catalogue-cohort2-2026-27.json';
import { getBhuPgProgrammePage, bhuPgCatalogueInfo, validateBhuPgProgrammeCatalogue2 } from '@/lib/bhu-pg-programme-catalogue';
import BhuPgProgrammesPage from '@/app/(public)/official-bhu-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-bhu-pg-programmes'}));
afterEach(cleanup);
describe('reviewed additional BHU PG programme codes',()=>{
    it('pins independent source cohort, exact code breadth, duration and mappings',()=>{
        expect(validateBhuPgProgrammeCatalogue2(raw2)).toEqual(raw2);
        expect(raw2.prospectusSha256).toBe(raw.prospectusSha256);
        expect(new Set([...raw.records,...raw2.records].map(r=>r.code)).size).toBe(66);
        expect(bhuPgCatalogueInfo.total).toBe(66);
        expect(raw2.records.every(r=>r.studyMode===null&&r.durationYears===2&&r.durationSemesters===4)).toBe(true);
        expect(raw2.records.map(r=>r.code)).toEqual(['PG0470','PGA385S','PG0390','PG0391','PG0701','PG0366','PG0367','PG0369','PG0370','PG0371','PG0372','PG0373','PG0466','PG0709S','PG0460','PG0714S','PG0725S','PG0461','PG0464S','PG0497','PG0465S','PG0462','PG0463S','PG0707S','PG0724S','PG0467S','PG0703S','PG0708S','PG0361','PG0360','PG0364','PG0362','PG0363']);
        expect(raw2.records.filter(r=>r.section.startsWith('7.'))).toHaveLength(7);
        expect(raw2.records.filter(r=>r.section.startsWith('10.'))).toHaveLength(5);
        const mutated=structuredClone(raw2);mutated.records[0].code=raw.records[0].code;
        expect(()=>validateBhuPgProgrammeCatalogue2(mutated)).toThrow();
        mutated.records[0].code=raw2.records[0].code;mutated.records[0].pdfPages=[74];
        expect(()=>validateBhuPgProgrammeCatalogue2(mutated)).toThrow();
    });
    it('groups MBA alternatives once and preserves exact paper plus historical additional selection',async()=>{
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'3'})}));
        const mba=screen.getByRole('heading',{name:'MASTER OF BUSINESS ADMINISTRATION'}).closest('li')!;
        expect(within(mba).getByText('BHU PGA385S')).toBeInTheDocument();
        expect(within(mba).getByText('COQP12')).toBeInTheDocument();
        expect(within(mba).getByText(/Financial Management, Foreign Trade, and Risk and Insurance/)).toBeInTheDocument();
        expect(within(mba).getByText(/group discussion and personal interview/)).toBeInTheDocument();
        expect(within(mba).getByRole('link',{name:/Bulletin PDF p76/})).toHaveAttribute('href',raw.prospectusUrl+'#page=76');
    });
    it('keeps practical examinations and MA/MSc psychology grouped, not alternate pathway padding',async()=>{
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'4'})}));
        expect(screen.getAllByText(/Historical CUET and practical examination at BHU/)).toHaveLength(7);
        cleanup();
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'5'})}));
        const psychology=screen.getByRole('heading',{name:'MASTER OF ARTS/SCIENCE IN PSYCHOLOGY'}).closest('li')!;
        expect(within(psychology).getByText('HUQP20')).toBeInTheDocument();
        expect(within(psychology).getByText(/counted together/)).toBeInTheDocument();
        expect(getBhuPgProgrammePage('5').records.map(r=>r.code)).not.toContain('PG0722');
        expect(screen.getByText(/GD\/PI or practical\/physical fitness tests/)).toBeInTheDocument();
    });
    it('retains all five exact MFA papers and source page coordinates on the bounded final page',async()=>{
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'6'})}));
        expect(screen.getByText(/Showing 61–66 of 66 source records/)).toBeInTheDocument();
        expect(screen.getAllByText(/portfolio\/original work presentation and interview/)).toHaveLength(5);
        const pottery=screen.getByRole('heading',{name:'MASTER OF FINE ARTS IN POTTERY AND CERAMICS'}).closest('li')!;
        expect(within(pottery).getByText('HUQP19')).toBeInTheDocument();
        for(const page of [119,122])expect(within(pottery).getByRole('link',{name:new RegExp('Bulletin PDF p'+page+' ')})).toHaveAttribute('href',raw.prospectusUrl+'#page='+page);
        expect(within(screen.getByRole('navigation',{name:'BHU programme catalogue pages'})).getByRole('link',{name:'Page 6'})).toHaveAttribute('aria-current','page');
    });
});
