// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {NiftUgCutoffExplorer} from '@/components/predictors/nift-ug-cutoff-explorer';
import {niftUgData,NIFT_UG_SOURCE,packNiftUgRows} from '@/lib/nift-ug-cutoffs';
describe('NIFT UG explorer',()=>{it('filters campus and programme, exact fractional ranks and source serial',()=>{
    render(<NiftUgCutoffExplorer packedRows={packNiftUgRows(niftUgData.records)}/>);
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1–25');
    fireEvent.click(screen.getByRole('button',{name:'Next'}));expect(screen.getByRole('status')).toHaveTextContent('Showing 26–50');
    fireEvent.change(screen.getByLabelText('NIFT campus'),{target:{value:'NIFT Bhubaneswar'}});
    fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'Bachelor of Design (Fashion Design)'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank pair');
    const table=screen.getByRole('table');expect(within(table).getAllByText('1406.5')).toHaveLength(2);
    expect(within(table).getByRole('link',{name:/Official table · Sr.No 1245/})).toHaveAttribute('href',NIFT_UG_SOURCE+'#ORCRGridView');
    fireEvent.change(screen.getByLabelText('Published round'),{target:{value:'Round 2'}});
    expect(within(table).getByText('1681')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/Official table · Sr.No 1095/})).toHaveAttribute('href',NIFT_UG_SOURCE+'#ORCRGridView');
    fireEvent.change(screen.getByLabelText('Published quota'),{target:{value:'Haryana Quota'}});
    expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');
});});
