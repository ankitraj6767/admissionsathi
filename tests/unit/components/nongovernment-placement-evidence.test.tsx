// @vitest-environment jsdom
import {render,screen} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {NirfPlacementCohorts} from '@/components/colleges/nirf-placement-cohorts';
import {validateNongovernmentPlacementEvidence} from '@/lib/nongovernment-placement-evidence';
import manifest from '../../../data/verified/nongovernment-nirf-placement-evidence-1.json';
describe('private/deemed institutional submitted outcome display',()=>{
    it('shows source submission year, counts, no annual inference and no ranking claim',()=>{
        const data=validateNongovernmentPlacementEvidence(manifest),r=data.institutions.find(r=>r.sourceId.includes('flame'))!;
        render(<NirfPlacementCohorts evidence={r}/>);
        expect(screen.getByText(/Institution-submitted NIRF 2026.*Management category/)).toBeTruthy();
        expect(screen.getByText(/Institution submission, not a ranking result/)).toBeTruthy();
        expect(screen.getByText(/Graduation AY 2024-25/)).toBeTruthy();
        expect(screen.getByText('144')).toBeTruthy();expect(screen.getByText('101')).toBeTruthy();
        expect(screen.getByText('Withheld: salary period not stated')).toBeTruthy();
        expect(screen.getByText(/NIRF submission ID: IR-M-U-1181/)).toBeTruthy();
        expect(screen.getByRole('link',{name:/Open official NIRF placement/}).getAttribute('href')).toBe(r.sourceUrl);
    });
});
