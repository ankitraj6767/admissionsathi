// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {UceedBdesCutoffExplorer} from '@/components/predictors/uceed-bdes-cutoff-explorer';
import {uceedBdesData,UCEED_BDES_PDF} from '@/lib/uceed-bdes-cutoffs';
describe('UCEED historical explorer',()=>{it('filters round, institute and exact category, distinguishes rank type and source',()=>{
 render(<UceedBdesCutoffExplorer rows={uceedBdesData.records}/>);
 fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'IIITDM Jabalpur'}});
 expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank pair');
 const table=screen.getByRole('table');expect(within(table).getByText('171')).toBeInTheDocument();
 expect(within(table).getByRole('link')).toHaveAttribute('href',UCEED_BDES_PDF(5));
 fireEvent.change(screen.getByLabelText('Published round'),{target:{value:'1'}});
 expect(within(table).getByText('142')).toBeInTheDocument();
 expect(within(table).getByRole('link')).toHaveAttribute('href',UCEED_BDES_PDF(1));
 fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'Open-PwD'}});
 expect(within(table).getByText('PwD rank within respective category')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Published category'),{target:{value:'FN'}});
 expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');
});});
