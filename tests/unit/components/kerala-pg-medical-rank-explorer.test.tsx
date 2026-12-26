// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {KeralaPgMedicalRankExplorer} from '@/components/predictors/kerala-pg-medical-rank-explorer';
import {keralaPgMedicalData} from '@/lib/kerala-pg-medical-ranks';
import {KERALA_PG_MEDICAL_SOURCE,packKeralaPgMedicalRows} from '@/lib/kerala-pg-medical-filters';
describe('Kerala PG medical historical explorer',()=>{it('filters exact published specialty/type/category and links the source page',()=>{
 render(<KeralaPgMedicalRankExplorer packedRows={packKeralaPgMedicalRows(keralaPgMedicalData.records)}/>);
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'KKM'}});
 expect(within(screen.getByRole('table')).getByText('251')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/p. 6, row 19/})).toHaveAttribute('href',KERALA_PG_MEDICAL_SOURCE+'#page=6');
 fireEvent.change(screen.getByLabelText('Published course'),{target:{value:'M S Otorhinolaryngology'}});
 expect(screen.getByLabelText('College')).toHaveValue('all');
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'KKM'}});
 expect(within(screen.getByRole('table')).getByText('6388')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Source type'),{target:{value:'S'}});
 expect(screen.getByLabelText('College')).toHaveValue('all');
 expect(within(screen.getByRole('table')).queryByText('6388')).not.toBeInTheDocument();
});});
