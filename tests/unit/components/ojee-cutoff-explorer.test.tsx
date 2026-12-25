// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {OjeeCutoffExplorer} from '@/components/predictors/ojee-cutoff-explorer';
import {ojeeCutoffData,OJEE_SOURCE} from '@/lib/ojee-cutoffs';
describe('OJEE explorer',()=>{it('filters exact pairs and keeps special categories distinct',()=>{
    render(<OjeeCutoffExplorer rows={ojeeCutoffData.records}/>);
    fireEvent.change(screen.getByLabelText('Institution'),{target:{value:'BPUT'}});
    fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'Computer Science and Engineering'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank pair');
    const table=screen.getByRole('table');expect(within(table).getByText('75585')).toBeInTheDocument();expect(within(table).getByText('286827')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/OJEE PDF p. 1/})).toHaveAttribute('href',OJEE_SOURCE+'#page=1');
    fireEvent.change(screen.getByLabelText('SPL CAT code'),{target:{value:'TF'}});
    fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'SC'}});
    expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');
    expect(screen.getByText(/Absence does not mean unavailable seats/)).toBeInTheDocument();
});});
