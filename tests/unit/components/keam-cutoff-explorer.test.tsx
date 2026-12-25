// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {KeamCutoffExplorer} from '@/components/predictors/keam-cutoff-explorer';
import {keamCutoffData,KEAM_SOURCE} from '@/lib/keam-cutoffs';
describe('KEAM explorer',()=>{it('filters exact cells with source links and empty state',()=>{
    render(<KeamCutoffExplorer rows={keamCutoffData.records}/>);
    fireEvent.change(screen.getByLabelText('CEE college code'),{target:{value:'MAC'}});
    fireEvent.change(screen.getByLabelText('Published branch'),{target:{value:'Computer Science and Engineering'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank');
    const table=screen.getByRole('table');expect(within(table).getByText('2286')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/CEE PDF p. 11/})).toHaveAttribute('href',KEAM_SOURCE+'#page=11');
    fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'EW'}});
    expect(screen.getByRole('status')).toHaveTextContent('0 matching published ranks');
    expect(screen.getByText(/Absence does not mean unavailable seats/)).toBeInTheDocument();
});});
