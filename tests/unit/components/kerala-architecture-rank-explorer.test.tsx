// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {KeralaArchitectureRankExplorer} from '@/components/predictors/kerala-architecture-rank-explorer';
import {keralaArchitectureData} from '@/lib/kerala-architecture-ranks';
import {keralaArchitectureSource,packKeralaArchitectureRows} from '@/lib/kerala-architecture-filters';
describe('Kerala architecture historical rank explorer',()=>{it('selects exact phase, retains provisional label and phase-specific official source link',()=>{
 render(<KeralaArchitectureRankExplorer packedRows={packKeralaArchitectureRows(keralaArchitectureData.records)}/>);
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'TVE'}});
 const table=screen.getByRole('table');expect(within(table).getByText('30')).toBeInTheDocument();
 expect(within(table).getByRole('link',{name:/p. 1, row 4/})).toHaveAttribute('href',keralaArchitectureSource(1).url+'#page=1');
 fireEvent.change(screen.getByLabelText('Published phase'),{target:{value:'2'}});
 expect(screen.getByLabelText('College')).toHaveValue('all');
 fireEvent.change(screen.getByLabelText('College'),{target:{value:'TVE'}});
 expect(within(table).getByText('32')).toBeInTheDocument();
 expect(within(table).getByText('Second Phase Allotment (Provisional) · SM')).toBeInTheDocument();
 expect(within(table).getByRole('link',{name:/p. 1, row 4/})).toHaveAttribute('href',keralaArchitectureSource(2).url+'#page=1');
 fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'DV'}});expect(screen.getByRole('status')).toHaveTextContent('0 matching published last ranks');
});});
