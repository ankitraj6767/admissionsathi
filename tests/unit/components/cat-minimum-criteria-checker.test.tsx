// @vitest-environment jsdom
import {afterEach,describe,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {CatMinimumCriteriaChecker} from '@/components/predictors/cat-minimum-criteria-checker';
import {CAT_POLICIES,CAT_HISTORICAL_POLICIES} from '@/lib/cat-minimum-criteria';

afterEach(cleanup);
describe('CAT minimum criteria year isolation and sectional-only screening',()=>{
    it('switching to historical clears personal scorecard inputs, selected category and search',()=>{
        render(<CatMinimumCriteriaChecker policies={CAT_POLICIES} historicalPolicies={CAT_HISTORICAL_POLICIES}/>);
        const year=screen.getByLabelText('Scorecard year / admission cycle');
        const input=screen.getByLabelText('Overall percentile');
        fireEvent.change(input,{target:{value:'95'}});
        fireEvent.change(screen.getByLabelText('Filter reviewed IIM programmes'),{target:{value:'Rohtak'}});
        const select=screen.getByLabelText('Exact printed category / column');
        fireEvent.change(select,{target:{value:'0'}});
        expect(screen.getByRole('heading',{name:'IIM Rohtak'})).toBeInTheDocument();
        fireEvent.change(year,{target:{value:'2025'}});
        expect(input).toHaveValue('');
        expect(screen.getByLabelText('Filter reviewed IIM programmes')).toHaveValue('');
        expect(screen.getByText(/Historical reference only/)).toBeInTheDocument();
        expect(screen.queryByRole('heading',{name:'IIM Rohtak'})).not.toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'IIM Jammu'})).toBeInTheDocument();
        expect(screen.getAllByLabelText('Exact printed category / column').every(e=>(e as HTMLSelectElement).value==='')).toBe(true);
        expect(screen.getByRole('heading',{name:'Check your CAT 2025 numerical thresholds'})).toBeInTheDocument();
        fireEvent.change(input,{target:{value:'90'}});
        fireEvent.change(year,{target:{value:'2026'}});
        expect(input).toHaveValue('');
        expect(screen.queryByText(/Historical reference only/)).not.toBeInTheDocument();
        expect(screen.getByRole('heading',{name:'IIM Rohtak'})).toBeInTheDocument();
    });
    it('Finance compares exactly three section values; blank overall is neither invalid nor a claimed cutoff',()=>{
        render(<CatMinimumCriteriaChecker policies={CAT_POLICIES} historicalPolicies={CAT_HISTORICAL_POLICIES}/>);
        fireEvent.change(screen.getByLabelText('Filter reviewed IIM programmes'),{target:{value:'PGP-Finance'}});
        const card=screen.getByRole('heading',{name:'IIM Kozhikode'}).closest('li')!;
        fireEvent.change(within(card).getByLabelText('Exact printed category / column'),{target:{value:'0'}});
        fireEvent.change(screen.getByLabelText('VARC percentile'),{target:{value:'70.01'}});
        fireEvent.change(screen.getByLabelText('DILR percentile'),{target:{value:'80.01'}});
        fireEvent.change(screen.getByLabelText('QA percentile'),{target:{value:'85.01'}});
        expect(screen.getByLabelText('Overall percentile')).toHaveValue('');
        expect(within(card).getByText('Not listed')).toBeInTheDocument();
        expect(within(card).getByText(/Listed sectional numerical minimums reached; an overall threshold is not listed/)).toBeInTheDocument();
        expect(screen.queryByText(/Enter valid percentiles/)).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('VARC percentile'),{target:{value:'70'}});
        expect(within(card).getByText(/At a listed boundary/)).toBeInTheDocument();
        expect(within(card).queryByText(/Listed sectional numerical minimums reached/)).not.toBeInTheDocument();
    });
});
