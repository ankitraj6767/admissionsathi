// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {KeralaMedicalRankExplorer} from '@/components/predictors/kerala-medical-rank-explorer';
import {keralaMedicalData} from '@/lib/kerala-medical-ranks';
import {KERALA_MEDICAL_SOURCE,packKeralaMedicalRows} from '@/lib/kerala-medical-filters';
describe('Kerala CEE medical historical rank explorer',()=>{it('filters MBBS/BDS, exact category and college, with source page links and dash omission',()=>{
 render(<KeralaMedicalRankExplorer packedRows={packKeralaMedicalRows(keralaMedicalData.records)}/>);
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'KKM'}});
 const table=screen.getByRole('table');expect(within(table).getByText('205')).toBeInTheDocument();
 expect(within(table).getByRole('link',{name:/p. 1, row 4/})).toHaveAttribute('href',KERALA_MEDICAL_SOURCE+'#page=1');
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'IDM'}});expect(screen.getByRole('status')).toHaveTextContent('0 matching published last ranks');
 fireEvent.change(screen.getByLabelText('Published course'),{target:{value:'BDS'}});expect(screen.getByLabelText('College')).toHaveValue('all');
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'KKD'}});expect(within(screen.getByRole('table')).getByText('2344')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/p. 3, row 2/})).toHaveAttribute('href',KERALA_MEDICAL_SOURCE+'#page=3');
});});
