// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {TneaVocationalCutoffExplorer} from '@/components/predictors/tnea-vocational-cutoff-explorer';
import {tneaVocationalData,TNEA_MARK_SOURCE,TNEA_RANK_SOURCE} from '@/lib/tnea-vocational-cutoffs';
describe('TNEA vocational cutoff explorer',()=>{
    it('shows separately sourced ranks and marks with exact page links',()=>{
        render(<TneaVocationalCutoffExplorer rows={tneaVocationalData.records}/>);
        fireEvent.change(screen.getByLabelText('College code'),{target:{value:'1'}});
        fireEvent.change(screen.getByLabelText('Published branch'),{target:{value:'MA'}});
        fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'BC'}});
        expect(screen.getByRole('status')).toHaveTextContent('1 matching published key');
        const table=screen.getByRole('table');
        expect(within(table).getByText('274')).toBeInTheDocument();
        expect(within(table).getByText('164')).toBeInTheDocument();
        expect(within(table).getByRole('link',{name:/Rank PDF p. 1/})).toHaveAttribute('href',TNEA_RANK_SOURCE+'#page=1');
        expect(within(table).getByRole('link',{name:/Mark PDF p. 2/})).toHaveAttribute('href',TNEA_MARK_SOURCE+'#page=2');
        fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'ST'}});
        expect(screen.getByRole('status')).toHaveTextContent('0 matching published keys');
        expect(screen.getByText(/Absence does not mean a seat was unavailable/)).toBeInTheDocument();
    });
});
