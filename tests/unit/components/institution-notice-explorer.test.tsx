// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RankNeutralAdmissionNoticeDirectory } from '@/components/admissions/rank-neutral-admission-notice-directory';
import { InstitutionNoticeExplorer } from '@/components/admissions/institution-notice-explorer';
import { institutionAdmissionNotices } from '@/lib/institution-admission-notices';
import { rankNeutralAdmissionNotices } from '@/lib/rank-neutral-admission-notices';
import { nongovernmentAdmissionNotices } from '@/lib/nongovernment-admission-notices';

const props={programme:institutionAdmissionNotices,regional:rankNeutralAdmissionNotices,nongovernment:nongovernmentAdmissionNotices,programmeReviewedOn:'2026-12-26',regionalReviewedOn:'2026-12-26',nongovernmentReviewedOn:'2026-12-26'};
const total=props.programme.length+props.regional.length+props.nongovernment.length;
const explorer=()=>within(screen.getByRole('region',{name:'Search all reviewed notices'}));
describe('shared notice discovery',()=>{
    it('shows exact aggregate counts, distinct jump targets and no duplicate search inputs',()=>{
        render(<InstitutionNoticeExplorer {...props}/>);
        expect(total).toBe(76);
        expect(props.regional).toHaveLength(45);
        expect(explorer().getByRole('status').textContent).toBe(`Matching ${total} of ${total} reviewed references`);
        expect(screen.getAllByRole('searchbox')).toHaveLength(1);
        for(const a of within(screen.getByRole('navigation',{name:'Jump to matching notice groups'})).getAllByRole('link')){
            expect(document.getElementById(a.getAttribute('href')!.slice(1))).not.toBeNull();
        }
    });
    it('combines exact ownership, region and recorded cycle and clears to all reviewed references',()=>{
        render(<InstitutionNoticeExplorer {...props}/>);
        const row=props.nongovernment.find(item=>item.ownership==='Deemed')!;
        fireEvent.change(explorer().getByLabelText('Institution group'),{target:{value:'Deemed'}});
        fireEvent.change(explorer().getByLabelText('State or union territory'),{target:{value:row.state}});
        fireEvent.change(explorer().getByLabelText('Recorded admission cycle'),{target:{value:row.cycle}});
        const matched=props.nongovernment.filter(item=>item.ownership==='Deemed'&&item.state===row.state&&item.cycle===row.cycle);
        expect(explorer().getByRole('status').textContent).toContain(`Matching ${matched.length} of ${total}`);
        expect(screen.getByRole('heading',{name:row.institutionName})).toBeTruthy();
        expect(screen.queryByRole('region',{name:'Find a programme notice'})).toBeNull();
        fireEvent.click(explorer().getByRole('button',{name:'Clear all filters'}));
        expect(explorer().getByRole('status').textContent).toContain(`Matching ${total} of ${total}`);
    });
    it('distinguishes notices with no schedule from those with exact dates, and offers one clear action for no matches',()=>{
        render(<InstitutionNoticeExplorer {...props}/>);
        fireEvent.change(explorer().getByLabelText('Schedule precision'),{target:{value:'none'}});
        const expected=[...props.programme,...props.regional,...props.nongovernment].filter(row=>!row.milestones.length);
        expect(explorer().getByRole('status').textContent).toContain(`Matching ${expected.length} of ${total}`);
        fireEvent.change(explorer().getByRole('searchbox'),{target:{value:'zz-no-matching-institution'}});
        expect(explorer().getByText(/does not establish that there are no admissions notices/)).toBeTruthy();
        expect(screen.queryByRole('navigation',{name:'Jump to matching notice groups'})).toBeNull();
        expect(screen.getAllByRole('button',{name:'Clear all filters'})).toHaveLength(1);
    });
    it('searches multiple reviewed cohorts with one term and preserves per-group source links',()=>{
        render(<InstitutionNoticeExplorer {...props}/>);
        fireEvent.change(explorer().getByRole('searchbox'),{target:{value:'Andhra Pradesh'}});
        const links=within(screen.getByRole('navigation',{name:'Jump to matching notice groups'})).getAllByRole('link');
        expect(links.length).toBeGreaterThan(1);
        expect(screen.getAllByRole('link',{name:/Open official (notice|source)/}).length).toBeGreaterThan(1);
    });
    it('does not classify a tentative month as historical before the reviewed month ends',()=>{
        const row={...props.nongovernment[0]!,milestones:[
            {label:'Earlier month',certainty:'tentative' as const,timing:{precision:'month' as const,month:'2026-11'}},
            {label:'Review month',certainty:'tentative' as const,timing:{precision:'month' as const,month:'2026-12'}},
        ]};
        render(<RankNeutralAdmissionNoticeDirectory rows={[row]} variant="nongovernment" reviewedOn="2026-12-26"/>);
        expect(screen.getByText(/November 2026.*Historical scheduled date at review/)).toBeTruthy();
        expect(screen.getByText(/December 2026.*Tentative in issuer notice/)).toBeTruthy();
    });
    it('finds the seven common IISER test-date references under the shared regional controls',()=>{
        render(<InstitutionNoticeExplorer {...props}/>);
        fireEvent.change(explorer().getByLabelText('Institution group'),{target:{value:'regional'}});
        fireEvent.change(explorer().getByRole('searchbox'),{target:{value:'IISER'}});
        expect(explorer().getByRole('status').textContent).toContain('Matching 7 of 76');
        const regional=within(screen.getByRole('region',{name:'Regional institution notices: 2026–27 and 2027'}));
        expect(regional.getByRole('status').textContent).toContain('Showing 7 of 45');
        expect(regional.getAllByText(/6 Jun 2027/)).toHaveLength(7);
        expect(screen.getAllByRole('searchbox')).toHaveLength(1);
        expect(screen.queryByRole('link',{name:/apply now/i})).toBeNull();
    });
    it('supports existing programme classifications without claiming they apply to other cohorts',()=>{
        render(<InstitutionNoticeExplorer {...props}/>);
        fireEvent.change(explorer().getByLabelText('Institution group'),{target:{value:'programme'}});
        fireEvent.change(explorer().getByLabelText('Field'),{target:{value:'Law'}});
        fireEvent.change(explorer().getByLabelText('Notice type'),{target:{value:'Counselling schedule'}});
        expect(explorer().getByRole('status').textContent).toContain('Matching 3 of');
        expect(screen.queryByRole('region',{name:'Regional institution notices: 2026–27 and 2027'})).toBeNull();
    });
});
