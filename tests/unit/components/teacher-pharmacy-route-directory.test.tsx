// @vitest-environment jsdom
import {render,screen,fireEvent} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {TeacherPharmacyRouteDirectory} from '@/components/predictors/teacher-pharmacy-route-directory';
import {teacherPharmacyData} from '@/lib/teacher-pharmacy-admission-routes';
describe('Teacher pharmacy route filter directory',()=>{
    it('filters sector, qualification and cycle without claiming absence',()=>{
        render(<TeacherPharmacyRouteDirectory entries={teacherPharmacyData.entries}/>);
        expect(screen.getByRole('status')).toHaveTextContent('15 documented routes · 10 institutions');
        fireEvent.change(screen.getByLabelText('Sector'),{target:{value:'Pharmacy'}});
        fireEvent.change(screen.getByLabelText('Qualification path'),{target:{value:'Lateral-entry pharmacy'}});
        expect(screen.getByRole('status')).toHaveTextContent('1 documented route · 1 institution');
        expect(screen.getByRole('link',{name:/Official route evidence.*Goa College of Pharmacy/})).toHaveAttribute('href',teacherPharmacyData.entries.find(e=>e.id==='goa-bpharm-lateral')?.source);
        fireEvent.change(screen.getByLabelText('Academic cycle'),{target:{value:'2027–28'}});
        expect(screen.getByRole('status')).toHaveTextContent('0 documented routes');
        expect(screen.getByText(/Missing entries do not mean a qualification is unavailable/)).toBeInTheDocument();
    });
});
