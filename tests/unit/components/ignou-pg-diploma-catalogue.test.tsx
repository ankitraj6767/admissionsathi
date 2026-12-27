/** @vitest-environment jsdom */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import raw from '../../../data/verified/ignou-pg-diploma-catalogue-january-2027.json';
import prior from '../../../data/verified/institution-prospectus-programmes-2026-27.json';
import certificates from '../../../data/verified/ignou-certificate-catalogue-january-2027.json';
import deb from '../../../data/verified/ugc-deb-july-2026-programmes.json';
import { getIgnouPgDiplomaPage, ignouPgDiplomaPageHref, validateIgnouPgDiplomaCatalogue } from '@/lib/ignou-pg-diploma-catalogue';
import IgnouPgDiplomasPage from '@/app/(public)/official-distance-programme-prospectus/ignou-pg-diplomas/page';
import ProspectusDirectoryPage from '@/app/(public)/official-distance-programme-prospectus/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-distance-programme-prospectus'}));
afterEach(cleanup);
describe('exact issuer postgraduate diploma catalogue',()=>{
    it('pins 39 unique programme codes distinct from earlier source cohorts and DEB diploma overlap',()=>{
        expect(validateIgnouPgDiplomaCatalogue(raw)).toEqual(raw);
        expect(new Set(raw.records.map(r=>r.code)).size).toBe(39);
        const priorIgnou=prior.institutions.find(g=>g.identity.sourceId==='issuer-ignou-new-delhi')!;
        expect(raw.prospectusSha256).toBe(priorIgnou.prospectusSha256);
        expect(raw.odlCatalogueHtmlSha256).toBe(certificates.odlCatalogueHtmlSha256);
        const oldCodes=new Set([...priorIgnou.programmes.map(r=>r.code),...certificates.records.map(r=>r.code)]);
        expect(raw.records.every(r=>!oldCodes.has(r.code)&&r.studyMode==='ODL'&&r.award==='Postgraduate diploma')).toBe(true);
        const ignouDeb=deb.records.filter(r=>r.institution.toUpperCase().includes('INDIRA GANDHI NATIONAL OPEN')&&r.programme.toUpperCase().includes('DIPLOMA'));
        expect(ignouDeb.map(r=>r.programme)).toEqual(['Post Graduate Diploma(CLIMATE CHANGE)']);
        expect(raw.records.some(r=>r.code==='PGDCCC'||r.code==='PGJMCT')).toBe(false);
        const changed=structuredClone(raw);changed.records[0].minimumMonths=1;
        expect(()=>validateIgnouPgDiplomaCatalogue(changed)).toThrow();
    });
    it('bounds pages and rejects malformed or multi-valued input',()=>{
        const all=['1','2','3','4'].flatMap(page=>getIgnouPgDiplomaPage(page).records);
        expect(all).toEqual(raw.records);
        expect(['1','2','3','4'].map(page=>getIgnouPgDiplomaPage(page).records.length)).toEqual([12,12,12,3]);
        for(const invalid of [undefined,'0','5','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getIgnouPgDiplomaPage(invalid).page).toBe(1);
        expect(ignouPgDiplomaPageHref(2)).toBe('/official-distance-programme-prospectus/ignou-pg-diplomas?page=2');
    });
    it('renders exact award, source, education prerequisites and duration',async()=>{
        render(await IgnouPgDiplomasPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 39 source records/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records/)).toBeInTheDocument();
        expect(screen.getByText(/postgraduate diploma is not a master’s degree/)).toBeInTheDocument();
        expect(screen.getByText(/Teacher at a higher-education institution/)).toBeInTheDocument();
        expect(screen.getAllByText(/Minimum 1 year · Maximum 3 years/)).toHaveLength(12);
        expect(screen.getByRole('link',{name:/PDF p55, row 136/})).toHaveAttribute('href',raw.prospectusUrl+'#page=55');
        expect(screen.getByRole('link',{name:/ODL catalogue \(code PGDESD\)/})).toHaveAttribute('href',raw.odlCatalogueUrl);
        expect(within(screen.getByRole('navigation',{name:'Postgraduate diploma catalogue pages'})).getByRole('link',{name:'Page 1'})).toHaveAttribute('aria-current','page');
    });
    it('preserves cross-page bridge-course requirement and management category thresholds',async()=>{
        render(await IgnouPgDiplomasPage({searchParams:Promise.resolve({page:'3'})}));
        expect(screen.getByText(/required bridge course BCS-012/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/PDF p58, row 184/})).toHaveAttribute('href',raw.prospectusUrl+'#page=58');
        expect(screen.getByRole('link',{name:/PDF p59, row 184/})).toHaveAttribute('href',raw.prospectusUrl+'#page=59');
        cleanup();
        render(await IgnouPgDiplomasPage({searchParams:Promise.resolve({page:'4'})}));
        expect(screen.getByText(/Showing 37–39 of 39 source records/)).toBeInTheDocument();
        expect(screen.getAllByText(/50% for general category or 45% for reserved category/)).toHaveLength(3);
        expect(screen.getByRole('heading',{name:'Post Graduate Diploma in Services Management'})).toBeInTheDocument();
    });
    it('connects from the existing prospectus directory while preserving certificate access',async()=>{
        render(await ProspectusDirectoryPage({searchParams:Promise.resolve({})}));
        expect(screen.getByRole('link',{name:/Explore 39 additional IGNOU postgraduate diploma references/})).toHaveAttribute('href','/official-distance-programme-prospectus/ignou-pg-diplomas');
        expect(screen.getByRole('link',{name:/Explore 32 additional IGNOU certificate references/})).toBeInTheDocument();
    });
});
