// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {JacDelhiCutoffExplorer} from '@/components/predictors/jac-delhi-cutoff-explorer';
import {jacDelhiData,jacDelhiCollege} from '@/lib/jac-delhi-cutoffs';
describe('JAC Delhi explorer',()=>{it('filters region/category, preserves priority suffix and links source page',()=>{
    render(<JacDelhiCutoffExplorer rows={jacDelhiData.records}/>);
    fireEvent.change(screen.getByLabelText('Institution'),{target:{value:'NSUT'}});
    fireEvent.change(screen.getByLabelText('Published branch'),{target:{value:'CSAI'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published cutoff rank');
    const table=screen.getByRole('table');expect(within(table).getByText('10316')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Published category code'),{target:{value:'GNCWD'}});
    expect(within(table).getByText('235458 (IV)')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/NSUT PDF p. 1/})).toHaveAttribute('href',jacDelhiCollege('NSUT').source+'#page=1');
    fireEvent.change(screen.getByLabelText('Published region'),{target:{value:'Outside Delhi Region'}});
    expect(within(table).getByText('6206')).toBeInTheDocument();
});});
