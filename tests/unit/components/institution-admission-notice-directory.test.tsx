// @vitest-environment jsdom
import { render, screen, fireEvent, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import InstitutionAdmissionNoticesPage from '@/app/(public)/institution-admission-notices/page';
import { InstitutionAdmissionNoticeDirectory } from '@/components/admissions/institution-admission-notice-directory';
import { institutionAdmissionNotices, institutionAdmissionNoticesReviewedOn } from '@/lib/institution-admission-notices';

describe('source-reviewed admission notices directory',()=>{
    it('shows official source links, conditional timing labels and no claim of live application status',()=>{
        render(<InstitutionAdmissionNoticesPage/>);
        expect(screen.getByRole('heading',{name:'Notice review, not a live status feed'})).toBeTruthy();
        const primary=within(screen.getByRole('region',{name:'Find a programme notice'}));
        expect(primary.getByRole('status').textContent).toContain('Showing 12 of 12 reviewed notices');
        const regional=within(screen.getByRole('region',{name:'Regional institution notices: 2026–27 and 2027'}));
        expect(regional.getByRole('status').textContent).toContain('Showing 21 of 21 regional notices');
        expect(regional.getAllByRole('link',{name:/Open official source/})).toHaveLength(21);
        expect(screen.getByText('Issuer-indexed; direct reopening unavailable.',{exact:false})).toBeTruthy();
        expect(screen.getAllByText(/28 Dec 2026 at 11:00/)).toHaveLength(2);
        expect(screen.getByText(/By the second week of January 2027/)).toBeTruthy();
        expect(screen.getAllByText('No exact schedule date included in this reference.').length).toBeGreaterThanOrEqual(3);
        expect(screen.getAllByRole('link',{name:/Open official notice/}).map(a=>a.getAttribute('href'))).toEqual(institutionAdmissionNotices.map(r=>r.sourceUrl));
        expect(screen.queryByRole('button',{name:/apply now/i})).toBeNull();
        expect(screen.queryByRole('link',{name:/apply now/i})).toBeNull();
    });
    it('lets students narrow to notice type, field, keyword and reset; empty is not closure',()=>{
        render(<InstitutionAdmissionNoticeDirectory rows={institutionAdmissionNotices} reviewedOn={institutionAdmissionNoticesReviewedOn}/>);
        fireEvent.change(screen.getByLabelText('Field'),{target:{value:'Law'}});
        fireEvent.change(screen.getByLabelText('Notice type'),{target:{value:'Counselling schedule'}});
        expect(screen.getByRole('status').textContent).toContain('Showing 3 of 12');
        fireEvent.change(screen.getByLabelText('Search institution, programme or date'),{target:{value:'unreviewed fake college'}});
        expect(screen.getByText(/No matching reviewed notices/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button',{name:'Clear filters'}));
        expect(screen.getByRole('status').textContent).toContain('Showing 12 of 12');
    });
});
