// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {HstesCutoffExplorer} from '@/components/predictors/hstes-cutoff-explorer';
import {hstesData,packHstesRows,publicHstesInstitutions,HSTES_SOURCE} from '@/lib/hstes-cutoffs';
describe('HSTES explorer',()=>{it('filters Co No, exact category, source page',()=>{
    render(<HstesCutoffExplorer packedRows={packHstesRows(hstesData.records)} institutions={publicHstesInstitutions(hstesData.institutions)}/>);
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1–25');
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(26);
    fireEvent.click(screen.getByRole('button',{name:'Next'}));
    expect(screen.getByRole('status')).toHaveTextContent('Showing 26');

    fireEvent.change(screen.getByLabelText('Institution'),{target:{value:'6'}});
    fireEvent.change(screen.getByLabelText('Published branch'),{target:{value:'Computer Engg.'}});
    expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank pair');
    const table=screen.getByRole('table');expect(within(table).getByText('38277.0')).toBeInTheDocument();
    expect(within(table).getByRole('link',{name:/Official table · row 3/})).toHaveAttribute('href',HSTES_SOURCE);
    fireEvent.change(screen.getByLabelText('Co No (counselling number)'),{target:{value:'2'}});
    expect(within(table).getByText('45193.0')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Published branch'),{target:{value:'Civil Engg.'}});
    fireEvent.change(screen.getByLabelText('Published category column'),{target:{value:'KM'}});
    expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');
});});
