// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {NongovernmentRegulatedProgrammeEvidence} from '@/components/colleges/nongovernment-regulated-programme-evidence';
import {validateNongovernmentRegulatedProgrammeEvidence} from '@/lib/nongovernment-regulated-programme-evidence';
import manifest from '../../../data/verified/nongovernment-regulated-programme-evidence-1.json';
describe('source-only programme recognition cautions',()=>{
    it('distinguishes historical, conflicting and general regulator references and retains direct links',()=>{
        render(<NongovernmentRegulatedProgrammeEvidence rows={validateNongovernmentRegulatedProgrammeEvidence(manifest).rows}/>);
        expect(screen.getByRole('heading',{name:'Official programme admission policy and regulator references'})).toBeTruthy();
        expect(screen.getByText(/Conflicting dated policy/)).toBeTruthy();
        expect(screen.getAllByText(/Historical regulator record/)).toHaveLength(2);
        expect(screen.getAllByText(/Verification route only/)).toHaveLength(3);
        expect(screen.getAllByRole('link',{name:/Verify with regulator/})).toHaveLength(6);
        expect(within(screen.getByRole('heading',{name:'Bachelor of Pharmacy (B.Pharm)'}).closest('li')!).getByText(/does not establish approval for 2026–27/)).toBeTruthy();
        expect(screen.queryByRole('link',{name:/apply now/i})).toBeNull();
    });
});
