// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { InstitutionScholarshipSources } from '@/components/colleges/institution-scholarship-sources';
import { validateInstitutionScholarshipSources } from '@/lib/institution-scholarship-sources';
import manifest from '../../../data/verified/institution-scholarship-sources-1.json';

describe('institution aid information display',()=>{
    const {rows}=validateInstitutionScholarshipSources(manifest);
    it('uses direct issuer links, exact date and batch scope, unknown availability, not apply buttons or amounts',()=>{
        const selected=[rows[0]!,rows[3]!,rows[10]!];
        render(<InstitutionScholarshipSources rows={selected}/>);
        expect(screen.getByText('2026-12-26')).toBeTruthy();
        expect(screen.getByText(/Application academic year not stated/)).toBeTruthy();
        expect(screen.getByText(/2026–27 onwards \(revised income rule only\)/)).toBeTruthy();
        expect(screen.getByText(/2026–27 prospectus/)).toBeTruthy();
        expect(screen.getByText(/do not establish your eligibility/)).toBeTruthy();
        expect(screen.queryByRole('button',{name:/apply/i})).toBeNull();
        const links=screen.getAllByRole('link');
        expect(links.map(a=>a.getAttribute('href'))).toEqual(selected.map(r=>r.sourceUrl));
        expect(screen.queryByText(/₹[\d,]+/)).toBeNull();
    });
    it('renders nothing without an exact identity reference',()=>{
        const {container}=render(<InstitutionScholarshipSources rows={[]}/>);
        expect(container.childElementCount).toBe(0);
    });
});
