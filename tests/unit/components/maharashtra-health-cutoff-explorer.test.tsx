// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {MaharashtraHealthCutoffExplorer} from '@/components/predictors/maharashtra-health-cutoff-explorer';
import {maharashtraHealthData} from '@/lib/maharashtra-health-cutoffs';
import {MAHARASHTRA_HEALTH_SOURCE,packMaharashtraHealthRows} from '@/lib/maharashtra-health-filters';
describe('Maharashtra health retrospective explorer',()=>{it('filters exact programme/college/quota and shows independent AIR and marks with source link',()=>{
 render(<MaharashtraHealthCutoffExplorer packedRows={packMaharashtraHealthRows(maharashtraHealthData.records)}/>);
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'01101'}});
 const table=screen.getByRole('table');expect(within(table).getByText('9622')).toBeInTheDocument();expect(within(table).getByText('556')).toBeInTheDocument();
 expect(within(table).getByRole('link',{name:/p. 1, Sr 1/})).toHaveAttribute('href',MAHARASHTRA_HEALTH_SOURCE+'#page=1');
 fireEvent.change(screen.getByLabelText('Published course'),{target:{value:'B.D.S.'}});expect(screen.getByLabelText('College')).toHaveValue('all');
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'02101'}});
 expect(within(table).getByText('75034')).toBeInTheDocument();expect(within(table).getByText('482')).toBeInTheDocument();
 expect(within(table).getByRole('link',{name:/p. 4, Sr 1/})).toHaveAttribute('href',MAHARASHTRA_HEALTH_SOURCE+'#page=4');
});});
