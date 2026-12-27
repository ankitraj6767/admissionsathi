/** @vitest-environment jsdom */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import raw from '../../../data/verified/bhu-pg-programme-catalogue-2026-27.json';
import raw2 from '../../../data/verified/bhu-pg-programme-catalogue-cohort2-2026-27.json';
import raw3 from '../../../data/verified/bhu-pg-programme-catalogue-cohort3-2026-27.json';
import raw4 from '../../../data/verified/bhu-pg-programme-catalogue-cohort4-2026-27.json';
import {getBhuPgProgrammePage,bhuPgCatalogueInfo,validateBhuPgProgrammeCatalogue4} from '@/lib/bhu-pg-programme-catalogue';
import BhuPgProgrammesPage from '@/app/(public)/official-bhu-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-bhu-pg-programmes'}));
afterEach(cleanup);
describe('fourth historical BHU PG source cohort, issuer Acharya awards',()=>{
    it('pins 19 additional exact disjoint codes and withholds contradictory eligibility',()=>{
        expect(validateBhuPgProgrammeCatalogue4(raw4)).toEqual(raw4);
        expect(raw4.prospectusSha256).toBe(raw.prospectusSha256);
        const codes=[...raw.records,...raw2.records,...raw3.records,...raw4.records].map(r=>r.code);
        expect(new Set(codes).size).toBe(115);
        expect(bhuPgCatalogueInfo.total).toBe(115);
        expect(codes).not.toContain('PG0293');
        expect(raw4.records.map(r=>r.code)).toEqual(['PG0298','PG0291','PG0289','PG0299','PG0290','PG0297','PG0287','PG0288','PG0286','PG0292','PG0295','PG0296','PG0294','PG0300','PG0281','PG0282','PG0283','PG0284','PG0285']);
        expect(raw4.records.every(r=>r.studyMode===null&&r.durationYears===2&&r.durationSemesters===4)).toBe(true);
        expect(raw4.records.filter(r=>r.cuetPgPaperCodes.includes('ACQP14')).map(r=>r.code)).toEqual(['PG0295','PG0296']);
        expect(raw4.records.filter(r=>r.cuetPgPaperCodes.includes('ACQP24')).map(r=>r.code)).toEqual(['PG0297','PG0294']);
        const mutation=structuredClone(raw4);mutation.records[0].title='MASTER OF ARTS IN BAUDDHA DARSHAN';
        expect(()=>validateBhuPgProgrammeCatalogue4(mutation)).toThrow();
    });
    it('retains issuer award names and subject entry pathways, discloses withheld source and no equivalence',async()=>{
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'9'})}));
        expect(screen.getByText(/no equivalence to another degree is inferred/)).toBeInTheDocument();
        expect(screen.getByText(/One Puranetihas programme code is withheld/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Puranetihas source, PDF p104/})).toHaveAttribute('href',raw.prospectusUrl+'#page=104');
        expect(screen.getByText(/Showing 97–108 of 115 source records/)).toBeInTheDocument();
        const jyotish=screen.getByRole('heading',{name:'ACHARYA IN JYOTISH – GANIT'}).closest('li')!;
        expect(within(jyotish).getByText('ACQP12')).toBeInTheDocument();
        expect(within(jyotish).getByText(/subject-specific Shastri qualification/)).toBeInTheDocument();
        const sahitya=screen.getByRole('heading',{name:'ACHARYA IN SAHITYA'}).closest('li')!;
        for(const p of [102,103])expect(within(sahitya).getByRole('link',{name:new RegExp('Bulletin PDF p'+p)})).toHaveAttribute('href',raw.prospectusUrl+'#page='+p);
    });
    it('preserves Yoga Shiksha special fee paper and literal Vedic award spelling, never infers modern degree',async()=>{
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'10'})}));
        expect(screen.getByText(/Showing 109–115 of 115 source records/)).toBeInTheDocument();
        const yoga=screen.getByRole('heading',{name:'ACHARYA IN YOGA SHIKSHA'}).closest('li')!;
        expect(within(yoga).getByText('COQP21')).toBeInTheDocument();
        expect(within(yoga).getByText(/Special Fee Program/)).toBeInTheDocument();
        expect(within(yoga).getByText(/one-year Yoga diploma/)).toBeInTheDocument();
        const yajurveda=screen.getByRole('heading',{name:'ACHARAYA IN SHUKLA YAJURVEDA'}).closest('li')!;
        expect(within(yajurveda).getByText('ACQP21')).toBeInTheDocument();
        expect(screen.getAllByText('Not verified from programme row')).toHaveLength(7);
        expect(within(screen.getByRole('navigation',{name:'BHU programme catalogue pages'})).getByRole('link',{name:'Page 10'})).toHaveAttribute('aria-current','page');
        expect(getBhuPgProgrammePage('11').page).toBe(1);
    });
});
