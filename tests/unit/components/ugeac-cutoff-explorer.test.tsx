// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {UgeacCutoffExplorer} from '@/components/predictors/ugeac-cutoff-explorer';
import {ugeacCutoffData,UGEAC_SOURCE} from '@/lib/ugeac-cutoffs';
describe('UGEAC explorer',()=>{it('filters exact pairs, states UR and CAT columns, links PDF',()=>{
    render(<UgeacCutoffExplorer rows={ugeacCutoffData.records}/>);
    fireEvent.change(screen.getByLabelText('Institution'),{target:{value:'BAK'}});
    fireEvent.change(screen.getByLabelText('Published course'),{target:{value:'COMPUTER SC. & ENGINEERING'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank pair');
    const table=screen.getByRole('table');expect(within(table).getByText('7')).toBeInTheDocument();expect(within(table).getByText('434')).toBeInTheDocument();
    expect(within(table).getByText('UR rank column')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/BCECEB PDF p. 1/})).toHaveAttribute('href',UGEAC_SOURCE+'#page=1');
    fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'SC'}});
    expect(within(table).getByText('CAT rank column')).toBeInTheDocument();expect(within(table).getByText('80')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'ST'}});
    fireEvent.change(screen.getByLabelText('Published seat type'),{target:{value:'Female'}});
    expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');
});});
