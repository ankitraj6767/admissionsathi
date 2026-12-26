// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {KeralaPgNursingRankExplorer} from '@/components/predictors/kerala-pg-nursing-rank-explorer';
import {keralaPgNursingData} from '@/lib/kerala-pg-nursing-ranks';
import {KERALA_PG_NURSING_SOURCE,packKeralaPgNursingRows} from '@/lib/kerala-pg-nursing-filters';
describe('Kerala postgraduate nursing historical explorer',()=>{it('filters exact printed programme/type/category and links the source page',()=>{
 render(<KeralaPgNursingRankExplorer packedRows={packKeralaPgNursingRows(keralaPgNursingData.records)}/>);
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'KKN'}});
 expect(within(screen.getByRole('table')).getByText('35')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/p. 3, row 10/})).toHaveAttribute('href',KERALA_PG_NURSING_SOURCE+'#page=3');
 fireEvent.change(screen.getByLabelText('Source type'),{target:{value:'S'}});
 expect(screen.getByLabelText('College')).toHaveValue('all');
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'GMN'}});
 expect(within(screen.getByRole('table')).getByText('219')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Published course'),{target:{value:'Obstetrics & Gynaaecology Nursing'}});
 expect(screen.getByLabelText('College')).toHaveValue('all');
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'GMN'}});
 expect(within(screen.getByRole('table')).getByText('522')).toBeInTheDocument();
});});
