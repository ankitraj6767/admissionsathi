// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RegionalScholarshipReferences } from '@/components/scholarship-finder/regional-scholarship-references';
import { loadRegionalScholarshipReferences,regionalScholarshipUrl } from '@/lib/regional-scholarship-references';

describe('official regional scholarship references',()=>{
    it('uses ten reviewed references; no personal or invented current status',()=>{
        const {rows}=loadRegionalScholarshipReferences();
        expect(rows).toHaveLength(10);
        expect(rows.every(row=>row.links.length>0&&row.links.every(url=>url.startsWith('https://')))).toBe(true);
        render(<RegionalScholarshipReferences/>);
        expect(screen.getByRole('heading',{name:'Regional and central scholarship programmes'})).toBeTruthy();
        expect(screen.getAllByText(/Historical notice · not a current application claim/).length).toBeGreaterThan(0);
        expect(screen.getAllByText(/Current portal reference · scheme terms not verified/).length).toBe(3);
        expect(screen.queryByText(/^Open now$/i)).toBeNull();
        expect(screen.queryByRole('textbox')).toBeNull();
    });
    it('rejects wrong authority and credential or scheme spoofing',()=>{
        expect(regionalScholarshipUrl('https://mahadbt.maharashtra.gov.in/schemes','Maharashtra')).toBeTruthy();
        expect(regionalScholarshipUrl('https://mahadbt.maharashtra.gov.in.evil.invalid/','Maharashtra')).toBeNull();
        expect(regionalScholarshipUrl('https://user:p@mahadbt.maharashtra.gov.in/','Maharashtra')).toBeNull();
        expect(regionalScholarshipUrl('https://mahadbt.maharashtra.gov.in/','Tamil Nadu')).toBeNull();
    });
});
