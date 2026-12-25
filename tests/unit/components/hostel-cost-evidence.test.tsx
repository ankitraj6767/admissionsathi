// @vitest-environment jsdom
import {describe,expect,it} from 'vitest';
import {render,screen} from '@testing-library/react';
import manifest from '../../../data/verified/hostel-cost-evidence-1.json';
import {validateHostelCostEvidence} from '@/lib/hostel-cost-evidence';
import {HostelCostEvidence} from '@/components/colleges/hostel-cost-evidence';
const rows=validateHostelCostEvidence(manifest).rows;
describe('official hostel component',()=>{
    it('shows historical scope, separate mess and refund components and direct source',()=>{
        render(<HostelCostEvidence rows={rows.filter(r=>r.sourceId==='IR-C-C-6377')}/>);
        expect(screen.getByText(/Historical period/)).toBeTruthy();
        expect(screen.getByText(/First-year residents/)).toBeTruthy();
        expect(screen.getByText('₹47,300',{exact:false})).toBeTruthy();
        expect(screen.getByText('Mess charges')).toBeTruthy();
        expect(screen.getByText(/Refundable under issuer terms/)).toBeTruthy();
        expect(screen.getByRole('link',{name:/Official schedule/}).getAttribute('href')).toContain('hinducollege.ac.in/');
    });
    it('does not imply availability and suppresses absent evidence',()=>{
        const {rerender}=render(<HostelCostEvidence rows={rows.filter(r=>r.sourceId==='IR-C-C-6415')}/>);
        expect(screen.getByText(/Room allotment, availability and final payable fees are not established/)).toBeTruthy();
        expect(screen.getByText(/Already included/)).toBeTruthy();
        expect(screen.getByText(/application deadline has passed/)).toBeTruthy();
        rerender(<HostelCostEvidence rows={[]}/>);
        expect(screen.queryByText('Official hostel and mess cost references')).toBeNull();
    });
});
