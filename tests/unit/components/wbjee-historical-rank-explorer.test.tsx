// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {WbjeeHistoricalRankExplorer} from '@/components/predictors/wbjee-historical-rank-explorer';
import {wbjeeData,WBJEE_ORCR} from '@/lib/wbjee-historical-ranks';
describe('historical WBJEE explorer',()=>{
    it('filters exact round, quota and category without making predictions',()=>{
        render(<WbjeeHistoricalRankExplorer rows={wbjeeData.rows}/>);
        expect(screen.getByRole('status')).toHaveTextContent('3 matching published rows');
        fireEvent.change(screen.getByLabelText('Quota'),{target:{value:'All India'}});
        fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'SC'}});
        expect(screen.getByRole('status')).toHaveTextContent('0 matching published rows');
        expect(screen.getByText(/Missing rows do not establish eligibility/)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'Open'}});
        fireEvent.change(screen.getByLabelText('Round'),{target:{value:'2'}});
        const table=screen.getByRole('table');
        expect(within(table).getByRole('link',{name:/Official row #2979.*Jadavpur University/})).toHaveAttribute('href',WBJEE_ORCR);
        expect(screen.getByRole('status')).toHaveTextContent('4 matching published rows');
    });
});
