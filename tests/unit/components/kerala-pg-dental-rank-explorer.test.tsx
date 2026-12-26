// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {KeralaPgDentalRankExplorer} from '@/components/predictors/kerala-pg-dental-rank-explorer';
import {keralaPgDentalData} from '@/lib/kerala-pg-dental-ranks';
import {KERALA_PG_DENTAL_SOURCE,packKeralaPgDentalRows} from '@/lib/kerala-pg-dental-filters';
describe('Kerala PG dental historical explorer',()=>{it('filters exact published specialty/type/category and links the source page',()=>{
 render(<KeralaPgDentalRankExplorer packedRows={packKeralaPgDentalRows(keralaPgDentalData.records)}/>);
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'KKD'}});
 expect(within(screen.getByRole('table')).getByText('36')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/p. 1, row 3/})).toHaveAttribute('href',KERALA_PG_DENTAL_SOURCE+'#page=1');
 fireEvent.change(screen.getByLabelText('Published course'),{target:{value:'Orthodontics and Dentofacial Orthopaedics'}});
 expect(screen.getByLabelText('College')).toHaveValue('all');
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'KKD'}});
 expect(within(screen.getByRole('table')).getByText('38')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Source type'),{target:{value:'S'}});
 expect(screen.getByLabelText('College')).toHaveValue('all');
 expect(within(screen.getByRole('table')).queryByText('38')).not.toBeInTheDocument();
});});
