// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {KeaCutoffExplorer} from '@/components/predictors/kea-cutoff-explorer';
import {keaCutoffData,KEA_SOURCE} from '@/lib/kea-ugcet-cutoffs';
describe('KEA explorer',()=>{it('filters exact cells with source links and empty state',()=>{
    render(<KeaCutoffExplorer rows={keaCutoffData.records}/>);
    fireEvent.change(screen.getByLabelText('KEA college code'),{target:{value:'E005'}});
    fireEvent.change(screen.getByLabelText('Published branch'),{target:{value:'COMPUTER SCIENCE AND ENGINEERING'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank');
    const table=screen.getByRole('table');expect(within(table).getByText('234')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/KEA PDF p. 2/})).toHaveAttribute('href',KEA_SOURCE+'#page=2');
    fireEvent.change(screen.getByLabelText('Published branch'),{target:{value:'COMPUTER SCIENCE AND ENGINEERING(DATA SCIENCE)'}});
    fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'GMK'}});
    expect(screen.getByRole('status')).toHaveTextContent('0 matching published ranks');
    expect(screen.getByText(/Absence does not mean unavailable seats/)).toBeInTheDocument();
});});
