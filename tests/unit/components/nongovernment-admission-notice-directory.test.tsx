// @vitest-environment jsdom
import {render,screen,within,fireEvent} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import InstitutionAdmissionNoticesPage from '@/app/(public)/institution-admission-notices/page';
describe('source-only private and deemed admission notices section',()=>{
    it('has shared accessible controls, dated/unknown notices and no open claim',()=>{
        render(<InstitutionAdmissionNoticesPage/>);
        const section=within(screen.getByRole('region',{name:'Private and deemed institution notices: 2026–27 and 2027'}));
        expect(section.getByRole('status').textContent).toContain('Showing 19 of 19 private/deemed notices');
        expect(section.getAllByRole('link',{name:/Open official source/})).toHaveLength(19);
        expect(section.getByText(/20 Jan 2027.*Published schedule/)).toBeTruthy();
        expect(section.getByText(/29 Nov 2026.*Historical scheduled date.*subject to change/)).toBeTruthy();
        expect(section.getAllByText('No applicant schedule date supplied by this reference.')).toHaveLength(7);
        expect(section.queryByRole('link',{name:/apply now/i})).toBeNull();
        fireEvent.change(screen.getByLabelText('Institution group'),{target:{value:'nongovernment'}});
        fireEvent.change(screen.getByLabelText('Search all institutions, programmes or dates'),{target:{value:'climate'}});
        expect(section.getByRole('status').textContent).toContain('Showing 1 of 19');
        expect(section.getByRole('heading',{name:'Azim Premji University'})).toBeTruthy();
        expect(screen.queryByRole('region',{name:'Regional institution notices: 2026–27 and 2027'})).toBeNull();
    });
});
