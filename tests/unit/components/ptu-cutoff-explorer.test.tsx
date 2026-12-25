// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {PtuCutoffExplorer} from '@/components/predictors/ptu-cutoff-explorer';
import {ptuData,PTU_SOURCE} from '@/lib/ptu-cutoffs';
describe('PTU explorer',()=>{it('filters exact source rank, seats and state quota',()=>{
    render(<PtuCutoffExplorer rows={ptuData.records}/>);
    fireEvent.change(screen.getByLabelText('Institution'),{target:{value:'college-13'}});
    fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'B.Tech. (Computer Science & Engineering)'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank');
    const table=screen.getByRole('table');expect(within(table).getByText('332')).toBeInTheDocument();expect(within(table).getByText('58')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/PTU PDF p. 121, row 2/})).toHaveAttribute('href',PTU_SOURCE+'#page=121');
    fireEvent.change(screen.getByLabelText('State Quota'),{target:{value:'Other'}});
    expect(within(table).getByText('1167')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'B.Tech. (Computer Science & Engineering) - TFW'}});
    expect(screen.getByRole('status')).toHaveTextContent('0 matching published ranks');
});});
