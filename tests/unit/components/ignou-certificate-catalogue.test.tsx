/** @vitest-environment jsdom */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import raw from '../../../data/verified/ignou-certificate-catalogue-january-2027.json';
import prior from '../../../data/verified/institution-prospectus-programmes-2026-27.json';
import deb from '../../../data/verified/ugc-deb-july-2026-programmes.json';
import { getIgnouCertificatePage, ignouCertificatePageHref, validateIgnouCertificateCatalogue } from '@/lib/ignou-certificate-catalogue';
import IgnouCertificatesPage from '@/app/(public)/official-distance-programme-prospectus/ignou-certificates/page';
import ProspectusDirectoryPage from '@/app/(public)/official-distance-programme-prospectus/page';
vi.mock('next/navigation',()=>({useRouter:()=>({prefetch:vi.fn(),push:vi.fn()}),usePathname:()=>'/official-distance-programme-prospectus'}));
afterEach(cleanup);
describe('exact issuer certificate catalogue',()=>{
    it('pins 32 unique programme codes and non-degree titles, separated from previous degree cohort',()=>{
        expect(validateIgnouCertificateCatalogue(raw)).toEqual(raw);
        expect(new Set(raw.records.map(r=>r.code)).size).toBe(32);
        expect(raw.records.filter(r=>r.award==='Advanced certificate')).toHaveLength(1);
        const priorIgnou=prior.institutions.find(g=>g.identity.sourceId==='issuer-ignou-new-delhi')!;
        expect(raw.prospectusSha256).toBe(priorIgnou.prospectusSha256);
        const oldCodes=new Set(priorIgnou.programmes.map(r=>r.code));
        expect(raw.records.every(r=>!oldCodes.has(r.code)&&r.studyMode==='ODL')).toBe(true);
        const ignouDeb=deb.records.filter(r=>r.institution.toUpperCase().includes('INDIRA GANDHI NATIONAL OPEN'));
        expect(ignouDeb).toHaveLength(141);
        expect(ignouDeb.some(r=>r.programme.toLowerCase().includes('certificate'))).toBe(false);
        const changed=structuredClone(raw);changed.records[0].eligibilitySummary='Anything accepted';
        expect(()=>validateIgnouCertificateCatalogue(changed)).toThrow();
    });
    it('bounds pages to 12 records, rejects malformed and multi-valued input',()=>{
        const all=['1','2','3'].flatMap(page=>getIgnouCertificatePage(page).records);
        expect(all).toEqual(raw.records);
        expect(['1','2','3'].map(page=>getIgnouCertificatePage(page).records.length)).toEqual([12,12,8]);
        for(const invalid of [undefined,'0','4','01','1.2','1e0','2 ','1&x=2',['2'],['2','3'],999])expect(getIgnouCertificatePage(invalid).page).toBe(1);
        expect(ignouCertificatePageHref(2)).toBe('/official-distance-programme-prospectus/ignou-certificates?page=2');
    });
    it('renders source-limited exact eligibility, min/max and page links without false course claims',async()=>{
        render(await IgnouCertificatesPage({searchParams:Promise.resolve({page:'1'})}));
        expect(screen.getByText(/Showing 1–12 of 32 source records/)).toBeInTheDocument();
        expect(screen.getByText(/not canonical course records/)).toBeInTheDocument();
        expect(screen.getByText(/Sponsored teachers from Navodaya Vidyalaya Samiti only/)).toBeInTheDocument();
        expect(screen.getByText(/No academic qualification specified; applicant must be 18/)).toBeInTheDocument();
        expect(screen.getAllByText(/Minimum 6 months · Maximum 2 years/)).toHaveLength(12);
        expect(screen.getByRole('link',{name:/PDF p64, row 238/})).toHaveAttribute('href',raw.prospectusUrl+'#page=64');
        expect(screen.getByRole('link',{name:/ODL catalogue \(code CDM\)/})).toHaveAttribute('href',raw.odlCatalogueUrl);
        expect(within(screen.getByRole('navigation',{name:'Certificate catalogue pages'})).getByRole('link',{name:'Page 1'})).toHaveAttribute('aria-current','page');
    });
    it('renders last page and connects from existing public prospectus directory',async()=>{
        render(await IgnouCertificatesPage({searchParams:Promise.resolve({page:'3'})}));
        expect(screen.getByText(/Showing 25–32 of 32 source records/)).toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'Certificate in Korean Language & Culture'})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/PDF p66, row 280/})).toHaveAttribute('href',raw.prospectusUrl+'#page=66');
        cleanup();
        render(await ProspectusDirectoryPage({searchParams:Promise.resolve({})}));
        expect(screen.getByRole('link',{name:/Explore 32 additional IGNOU certificate references/})).toHaveAttribute('href','/official-distance-programme-prospectus/ignou-certificates');
    });
});
