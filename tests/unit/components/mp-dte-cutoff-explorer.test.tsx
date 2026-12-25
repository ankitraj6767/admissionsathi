// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {MpDteCutoffExplorer} from '@/components/predictors/mp-dte-cutoff-explorer';
import {mpDteCutoffData,MP_DTE_SOURCE} from '@/lib/mp-dte-cutoffs';
describe('MP DTE explorer',()=>{it('filters exact common ranks, preserves category codes and source row',()=>{
    render(<MpDteCutoffExplorer rows={mpDteCutoffData.records}/>);
    fireEvent.change(screen.getByLabelText('Institution'),{target:{value:'SGSITS'}});
    fireEvent.change(screen.getByLabelText('Published branch code'),{target:{value:'CSE'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank pair');
    const table=screen.getByRole('table');expect(within(table).getByText('6162')).toBeInTheDocument();expect(within(table).getByText('18410')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/DTE PDF p. 54, row 2164/})).toHaveAttribute('href',MP_DTE_SOURCE+'#page=54');
    fireEvent.change(screen.getByLabelText('Domicile code'),{target:{value:'AI'}});
    expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');
});});
