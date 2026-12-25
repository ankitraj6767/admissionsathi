// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {CgDteCutoffExplorer} from '@/components/predictors/cg-dte-cutoff-explorer';
import {cgDteData,CG_DTE_SOURCE} from '@/lib/cg-dte-cutoffs';
describe('CG DTE explorer',()=>{it('filters exact ranks and source pages',()=>{
    render(<CgDteCutoffExplorer rows={cgDteData.records}/>);
    fireEvent.change(screen.getByLabelText('Institution'),{target:{value:'BITD'}});
    fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'Computer Science & Engineering'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank pair');
    const table=screen.getByRole('table');expect(within(table).getByText('2')).toBeInTheDocument();expect(within(table).getByText('22')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/CG DTE PDF p. 3/})).toHaveAttribute('href',CG_DTE_SOURCE+'#page=3');
    fireEvent.change(screen.getByLabelText('Allotted subcategory'),{target:{value:'EX'}});
    expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');
});});
