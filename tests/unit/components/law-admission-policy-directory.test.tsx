// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {LawAdmissionPolicyDirectory} from '@/components/predictors/law-admission-policy-directory';
import {lawPolicyData} from '@/lib/law-admission-policies';
describe('Law admission policy directory',()=>{
    it('filters exact programme level and lets students compare current routes',()=>{
        render(<LawAdmissionPolicyDirectory entries={lawPolicyData.entries}/>);
        expect(screen.getByRole('status')).toHaveTextContent('10 matching institutions');
        fireEvent.click(screen.getByRole('button',{name:'Compare Chanakya National Law University'}));
        fireEvent.change(screen.getByLabelText('Entrance exam'),{target:{value:'AILET'}});
        fireEvent.change(screen.getByLabelText('Programme level'),{target:{value:'PG'}});
        expect(screen.getByRole('status')).toHaveTextContent('1 matching institution');
        fireEvent.click(screen.getByRole('button',{name:'Compare National Law University Delhi'}));
        const compare=screen.getByRole('region',{name:'Selected law route comparison'});
        expect(within(compare).getByText('Compare selected routes (2/3)')).toBeInTheDocument();
        expect(within(compare).getByRole('link',{name:/Read official notice.*National Law University Delhi/})).toHaveAttribute('href',lawPolicyData.ailetInvitation);
        expect(within(compare).getByText(/Neither guarantees admission/)).toBeInTheDocument();
        fireEvent.click(within(compare).getByRole('button',{name:'Clear comparison'}));
        expect(screen.queryByRole('region',{name:'Selected law route comparison'})).not.toBeInTheDocument();
    });
});
