// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {KeralaPharmacyRankExplorer} from '@/components/predictors/kerala-pharmacy-rank-explorer';
import {keralaPharmacyData} from '@/lib/kerala-pharmacy-ranks';
import {KERALA_PHARMACY_SOURCE,packKeralaPharmacyRows} from '@/lib/kerala-pharmacy-filters';
describe('Kerala B.Pharm explorer',()=>{it('filters exact source type/category and paginates 25 rows',()=>{
 render(<KeralaPharmacyRankExplorer packedRows={packKeralaPharmacyRows(keralaPharmacyData.records)}/>);
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'ALB'}});expect(within(screen.getByRole('table')).getByText('1249')).toBeInTheDocument();expect(within(screen.getByRole('table')).getByRole('link',{name:/p. 1, row 3/})).toHaveAttribute('href',KERALA_PHARMACY_SOURCE+'#page=1');
 fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'LA'}});expect(screen.getByRole('status')).toHaveTextContent('0 matching published last ranks');
 fireEvent.change(screen.getByLabelText('Published college type'),{target:{value:'S'}});fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'SM'}});expect(screen.getByLabelText('College')).toHaveValue('all');expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(26);fireEvent.click(screen.getByRole('button',{name:'Next'}));expect(screen.getByRole('status')).toHaveTextContent('Showing 26–50');
});});
