// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {TelanganaEapcetCutoffExplorer} from '@/components/predictors/telangana-eapcet-cutoff-explorer';
import {tgCutoffCells} from '@/lib/telangana-eapcet-cutoffs';
describe('Telangana EAPCET cutoff explorer',()=>{
    it('uses exact source columns and filters by branch and phase',()=>{
        render(<TelanganaEapcetCutoffExplorer cells={tgCutoffCells}/>);
        expect(screen.getByRole('status')).toHaveTextContent('5 matching published cells');
        fireEvent.change(screen.getByLabelText('Campus college'),{target:{value:'OUCT'}});
        fireEvent.change(screen.getByLabelText('Branch'),{target:{value:'CHE'}});
        fireEvent.change(screen.getByLabelText('Counselling phase'),{target:{value:'Second Phase'}});
        expect(screen.getByRole('status')).toHaveTextContent('1 matching published cell');
        const table=screen.getByRole('table');
        expect(within(table).getByText('20,749')).toBeInTheDocument();
        expect(within(table).getByRole('link',{name:/Official PDF, p. 24.*OUCT/})).toHaveAttribute('href','https://tgeapcet.nic.in/files/TGEAPCET_2025_LASTRANKS_SecondPhase.pdf#page=24');
        expect(screen.getByText(/girls are also eligible for boys seats/)).toBeInTheDocument();
    });
});
