// @vitest-environment jsdom
import {afterEach,describe,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {BitsatFinalCutoffRows} from '@/components/predictors/bitsat-final-cutoff-rows';
import {getBitsatFinalCutoffEvidence,BITSAT_CUTOFF_SOURCE} from '@/lib/bitsat-final-cutoff-evidence';

const props={pairs:getBitsatFinalCutoffEvidence().pairs,sourceUrl:BITSAT_CUTOFF_SOURCE};
const input=()=>screen.getByLabelText('Official score (optional)');
const confirmation=()=>screen.getByRole('checkbox',{name:/confirm the exact scorecard cycle/});
const threshold=/At selected year’s final cutoff/;
afterEach(cleanup);
describe('BITSAT exact official final cutoff comparison',()=>{
    it('compares selected scorecard cycle with exact campus/programme and retains tie boundary',()=>{
        const {container}=render(<BitsatFinalCutoffRows {...props}/>);
        fireEvent.change(screen.getByLabelText('Exact campus'),{target:{value:'Pilani'}});
        fireEvent.change(screen.getByLabelText('Exact programme'),{target:{value:'B.E. Computer Science'}});
        expect(screen.getAllByRole('listitem')).toHaveLength(1);
        const row=screen.getByRole('listitem');
        expect(within(row).getByText('304 / 390')).toBeInTheDocument();
        expect(within(row).getByText('308 / 390')).toBeInTheDocument();
        const sourceLinks=within(row).getAllByRole('link',{name:/Issuer table 1, row 7/});
        expect(sourceLinks).toHaveLength(2);
        expect(sourceLinks[0]).toHaveAttribute('href',expect.stringContaining('yr=2025-2026'));
        expect(sourceLinks[1]).toHaveAttribute('href',expect.stringContaining('yr=2026-2027'));
        fireEvent.change(input(),{target:{value:'308'}});
        expect(screen.queryByText(threshold)).not.toBeInTheDocument();
        fireEvent.click(confirmation());
        expect(screen.getByText(threshold)).toBeInTheDocument();
        fireEvent.change(input(),{target:{value:'3080'}});
        expect(input()).toHaveValue('3080');
        expect(input()).toHaveAttribute('aria-invalid','true');
        expect(confirmation()).not.toBeChecked();
        expect(screen.queryByText(threshold)).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Scorecard academic cycle'),{target:{value:'2025-2026'}});
        expect(input()).toHaveValue('');
        fireEvent.change(input(),{target:{value:'305'}});
        fireEvent.click(confirmation());
        expect(within(row).getByText(/Above selected year’s final cutoff/)).toBeInTheDocument();
        expect(container.querySelector('form')).toBeNull();
        expect(input()).not.toHaveAttribute('name');
    },15000);
    it('does not substitute missing prior-year source and clears confirmation on exact filter changes',()=>{
        render(<BitsatFinalCutoffRows {...props}/>);
        fireEvent.change(screen.getByLabelText('Scorecard academic cycle'),{target:{value:'2025-2026'}});
        fireEvent.change(screen.getByLabelText('Exact programme'),{target:{value:'B.E. Pharmaceutical Engg.'}});
        fireEvent.change(input(),{target:{value:'390'}});
        fireEvent.click(confirmation());
        expect(screen.getAllByText(/No reviewed numerical cutoff/)).toHaveLength(2);
        expect(screen.getByRole('button',{name:'Above or at (0)'})).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button',{name:'Above or at (0)'}));
        expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Exact campus'),{target:{value:'Pilani'}});
        expect(confirmation()).not.toBeChecked();
        expect(screen.getAllByRole('listitem')).toHaveLength(1);
    },15000);
});
