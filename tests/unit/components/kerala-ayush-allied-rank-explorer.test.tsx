// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {KeralaAyushAlliedRankExplorer} from '@/components/predictors/kerala-ayush-allied-rank-explorer';
import {keralaAyushAlliedData} from '@/lib/kerala-ayush-allied-ranks';
import {KERALA_AYUSH_ALLIED_SOURCE,packKeralaAyushAlliedRows} from '@/lib/kerala-ayush-allied-filters';
describe('Kerala AYUSH/allied historical rank explorer',()=>{it('filters exact programme/type/category, keeps source coordinates and omits dashes',()=>{
 render(<KeralaAyushAlliedRankExplorer packedRows={packKeralaAyushAlliedRows(keralaAyushAlliedData.records)}/>);
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'TVA'}});
 expect(within(screen.getByRole('table')).getByText('7718')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/p. 1, row 18/})).toHaveAttribute('href',KERALA_AYUSH_ALLIED_SOURCE+'#page=1');
 fireEvent.change(screen.getByLabelText('Published course'),{target:{value:'BSMS'}});
 expect(screen.getByLabelText('Published college type')).toHaveValue('S');
 expect(screen.getByLabelText('College')).toHaveValue('all');
 expect(within(screen.getByRole('table')).getByText('33689')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'SC'}});expect(screen.getByRole('status')).toHaveTextContent('0 matching published last ranks');
});});
