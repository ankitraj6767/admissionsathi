/** @vitest-environment jsdom */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import raw from '../../../data/verified/bhu-pg-programme-catalogue-2026-27.json';
import raw2 from '../../../data/verified/bhu-pg-programme-catalogue-cohort2-2026-27.json';
import raw3 from '../../../data/verified/bhu-pg-programme-catalogue-cohort3-2026-27.json';
import { getBhuPgProgrammePage, bhuPgCatalogueInfo, validateBhuPgProgrammeCatalogue3 } from '@/lib/bhu-pg-programme-catalogue';
import BhuPgProgrammesPage from '@/app/(public)/official-bhu-pg-programmes/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-bhu-pg-programmes'}));
afterEach(cleanup);
describe('third historical BHU PG source cohort',()=>{
    it('pins 30 exact additional codes and rejects alterations without counting alternative graduate pathways',()=>{
        expect(validateBhuPgProgrammeCatalogue3(raw3)).toEqual(raw3);
        expect(raw3.prospectusSha256).toBe(raw.prospectusSha256);
        const codes=[...raw.records,...raw2.records,...raw3.records].map(r=>r.code);
        expect(new Set(codes).size).toBe(96);
        expect(bhuPgCatalogueInfo.total).toBe(115);
        expect(raw3.records.every(r=>r.studyMode===null&&r.durationYears===2&&r.durationSemesters===4)).toBe(true);
        expect(raw3.records.map(r=>r.code)).toEqual(['PG0340','PG0354','PG0715','PG0355S','PG0356S','PG0702S','PG0473S','PG0275','PG0303','PG0713','PG0381S','PG0493','PG0447','PG0442','PG0453','PG0445','PG0437','PG0458','PG0451','PG0450','PG0457','PG0446','PG0443','PG0444','PG0721','PG0704S','PG0705S','PG0706S','PG0710S','PG0723S']);
        for(const withheld of ['PG0727','PG0726','PG0352S','PGB475','PG0301'])expect(codes).not.toContain(withheld);
        expect(raw3.records.filter(r=>r.programmeType==='Vocational Program')).toHaveLength(5);
        const mutation=structuredClone(raw3);mutation.records[0].code=raw2.records[0].code;
        expect(()=>validateBhuPgProgrammeCatalogue3(mutation)).toThrow();
        mutation.records[0].code=raw3.records[0].code;mutation.records[0].cuetPgPaperCodes=['SCQP99'];
        expect(()=>validateBhuPgProgrammeCatalogue3(mutation)).toThrow();
    });
    it('groups shared agriculture and horticulture paper exactly and retains agricultural engineering title',async()=>{
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'6'})}));
        const ag=screen.getByRole('heading',{name:'MASTER OF SCIENCE IN AGRICULTURE / MASTER OF SCIENCE IN HORTICULTURE'}).closest('li')!;
        expect(within(ag).getByText('BHU PG0340')).toBeInTheDocument();
        expect(within(ag).getByText('SCQP01')).toBeInTheDocument();
        expect(within(ag).getByText(/Counted once/)).toBeInTheDocument();
        expect(within(ag).getByRole('link',{name:/Bulletin PDF p27/})).toHaveAttribute('href',raw.prospectusUrl+'#page=27');
        const engineering=screen.getByRole('heading',{name:'MASTER OF TECHNOLOGY IN AGRICULTURAL ENGINEERING (SOIL AND WATER CONSERVATION ENGINEERING)'}).closest('li')!;
        expect(within(engineering).getByText('MTQP11')).toBeInTheDocument();
    });
    it('retains explicitly female-only past eligibility, grouped environmental alternatives and historical MBA selection',async()=>{
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'7'})}));
        const bio=screen.getByRole('heading',{name:'MASTER OF SCIENCE IN BIO-INFORMATICS'}).closest('li')!;
        expect(within(bio).getByText(/restricts this Mahila Mahavidyalaya programme to female candidates/)).toBeInTheDocument();
        expect(within(bio).getByText('SCQP06')).toBeInTheDocument();
        const env=screen.getByRole('heading',{name:'MASTER OF SCIENCE IN ENVIRONMENTAL SCIENCES'}).closest('li')!;
        expect(within(env).getByText(/General \/Special Program/)).toBeInTheDocument();
        expect(within(env).getByText(/alternatives are not counted separately/)).toBeInTheDocument();
        const mba=screen.getByRole('heading',{name:'MASTER OF BUSINESS ADMINISTRATION IN AGRIBUSINESS'}).closest('li')!;
        expect(within(mba).getByText('COQP12')).toBeInTheDocument();
        expect(within(mba).getByText(/group discussion and personal interview/)).toBeInTheDocument();
    });
    it('preserves physical fitness and vocational selection alternatives plus exact source page bounds',async()=>{
        render(await BhuPgProgrammesPage({searchParams:Promise.resolve({page:'8'})}));
        expect(screen.getByText(/Showing 85–96 of 115 source records/)).toBeInTheDocument();
        expect(screen.getByText(/both a CBT and physical fitness test/)).toBeInTheDocument();
        expect(screen.getAllByText(/GD\/PI, practical tests or physical fitness as applicable/)).toHaveLength(5);
        const lab=screen.getByRole('heading',{name:'MASTER OF VOCATION IN MEDICAL LABORATORY TECHNOLOGY'}).closest('li')!;
        expect(within(lab).getByText('SCQP20')).toBeInTheDocument();
        expect(within(lab).getByRole('link',{name:/Bulletin PDF p73/})).toHaveAttribute('href',raw.prospectusUrl+'#page=73');
        expect(getBhuPgProgrammePage('11').page).toBe(1);
    });
});
