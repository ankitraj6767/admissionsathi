// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {HpcetCutoffExplorer} from '@/components/predictors/hpcet-cutoff-explorer';
import {hpcetData,HPCET_SOURCE} from '@/lib/hpcet-cutoffs';
describe('HPCET explorer',()=>{it('filters exact values with explicit unspecified unit and source page',()=>{
    render(<HpcetCutoffExplorer rows={hpcetData.records}/>);
    fireEvent.change(screen.getByLabelText('Institution'),{target:{value:'institution-1'}});
    fireEvent.change(screen.getByLabelText('Published branch'),{target:{value:'CSE'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published cutoff value');
    const table=screen.getByRole('table');expect(within(table).getByText('357')).toBeInTheDocument();expect(within(table).getByText('Cutoff value (unit unspecified)')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/HPTU PDF p. 1, row 2/})).toHaveAttribute('href',HPCET_SOURCE+'#page=1');
    fireEvent.change(screen.getByLabelText('Published category column'),{target:{value:'SC · Main'}});
    expect(within(table).getByText('292')).toBeInTheDocument();
});});
