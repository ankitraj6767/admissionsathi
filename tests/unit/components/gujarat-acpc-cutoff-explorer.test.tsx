// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {GujaratAcpcCutoffExplorer} from '@/components/predictors/gujarat-acpc-cutoff-explorer';
import {gujaratAcpcData,GUJARAT_ACPC_SOURCE} from '@/lib/gujarat-acpc-cutoffs';
describe('Historical Gujarat ACPC explorer',()=>{
    it('filters explicit source institute and category, without treating absent rows as unavailable',()=>{
        render(<GujaratAcpcCutoffExplorer rows={gujaratAcpcData.records}/>);
        fireEvent.change(screen.getByLabelText('Institute entry'),{target:{value:'CEPT'}});
        fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'ST'}});
        expect(screen.getByRole('status')).toHaveTextContent('1 matching published row');
        const table=screen.getByRole('table');
        expect(within(table).getByText('41259.00')).toBeInTheDocument();
        expect(within(table).getByRole('link',{name:/Official PDF, p. 76.*CEPT/})).toHaveAttribute('href',GUJARAT_ACPC_SOURCE+'#page=76');
        fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'SC'}});
        expect(screen.getByRole('status')).toHaveTextContent('0 matching published rows');
        expect(screen.getByText(/absence does not establish seat availability or eligibility/)).toBeInTheDocument();
    });
});
