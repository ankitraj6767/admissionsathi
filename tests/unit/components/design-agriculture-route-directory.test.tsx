// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {DesignAgricultureRouteDirectory} from '@/components/predictors/design-agriculture-route-directory';
import {designAgriData} from '@/lib/design-agriculture-admission-routes';
describe('Design and agriculture admission routes',()=>{
    it('filters exam, authority and cycle without equating route and eligibility',()=>{
        render(<DesignAgricultureRouteDirectory entries={designAgriData.entries}/>);
        expect(screen.getByRole('status')).toHaveTextContent('17 documented routes · 10 institutions');
        fireEvent.change(screen.getByLabelText('Exam / entry route'),{target:{value:'UCEED'}});
        fireEvent.change(screen.getByLabelText('Admission authority'),{target:{value:'Institution admission'}});
        expect(screen.getByRole('status')).toHaveTextContent('1 documented route · 1 institution');
        expect(screen.getByRole('link',{name:/Official route evidence.*Centre for Environmental Planning.*Design/})).toHaveAttribute('href',designAgriData.entries.find(e=>e.id==='cept-bdes')?.source);
        fireEvent.change(screen.getByLabelText('Academic cycle'),{target:{value:'2027–28'}});
        expect(screen.getByRole('status')).toHaveTextContent('0 documented routes');
        expect(screen.getByText(/Missing entries do not imply an unavailable programme or ineligibility/)).toBeInTheDocument();
    });
});
