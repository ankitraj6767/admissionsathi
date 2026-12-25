// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {MedicalAdmissionRouteDirectory} from '@/components/predictors/medical-admission-route-directory';
import {medicalRouteData} from '@/lib/medical-admission-routes';
describe('Medical admission route directory',()=>{
    it('displays only matching route evidence and avoids false eligibility inference',()=>{
        render(<MedicalAdmissionRouteDirectory entries={medicalRouteData.entries}/>);
        expect(screen.getByRole('status')).toHaveTextContent('16 documented routes · 10 institutions');
        fireEvent.change(screen.getByLabelText('Programme level'),{target:{value:'PG dental'}});
        fireEvent.change(screen.getByLabelText('Entrance exam'),{target:{value:'NEET UG'}});
        expect(screen.getByRole('status')).toHaveTextContent('0 documented routes');
        expect(screen.getByText(/Other routes or programmes may exist/)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Entrance exam'),{target:{value:'INI-CET'}});
        expect(screen.getByRole('status')).toHaveTextContent('1 documented route · 1 institution');
        expect(screen.getByRole('link',{name:/Official evidence.*Jawaharlal.*MDS/})).toHaveAttribute('href',medicalRouteData.entries.find(e=>e.id==='jipmer-ini-mds')?.source);
    });
});
