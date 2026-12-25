// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {MbaAdmissionPolicyDirectory} from '@/components/predictors/mba-admission-policy-directory';
import {mbaPolicyData} from '@/lib/mba-admission-policies';
describe('MBA policy directory',()=>{
    it('filters official routes and compares selected institutions with scope',()=>{
        render(<MbaAdmissionPolicyDirectory entries={mbaPolicyData.entries}/>);
        expect(screen.getByRole('status')).toHaveTextContent('9 matching official sources');
        fireEvent.click(screen.getByRole('button',{name:'Compare Indian Institute of Management Ahmedabad'}));
        fireEvent.click(screen.getByRole('button',{name:'Compare Indian Institute of Management Calcutta'}));
        const compare=screen.getByRole('region',{name:'Selected policy comparison'});
        expect(within(compare).getByText('Compare selected routes (2/3)')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Entrance exam'),{target:{value:'XAT'}});
        expect(screen.getByRole('status')).toHaveTextContent('1 matching official source');
        fireEvent.click(screen.getByRole('button',{name:/Compare XLRI/}));
        expect(within(compare).getByText('Compare selected routes (3/3)')).toBeInTheDocument();
        expect(within(compare).getByText('2027 intake',{exact:false})).toBeInTheDocument();
        expect(within(compare).getByRole('link',{name:/Read official admission route.*XLRI/})).toHaveAttribute('href','https://xlri.ac.in/academic-programmes/admission-procedure/overview/xat');
        fireEvent.click(within(compare).getByRole('button',{name:'Clear comparison'}));
        expect(screen.queryByRole('region',{name:'Selected policy comparison'})).not.toBeInTheDocument();
    });
});
