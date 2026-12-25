// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {NiftPgRankExplorer} from '@/components/predictors/nift-pg-rank-explorer';
import {niftPgData} from '@/lib/nift-pg-ranks';
import {NIFT_PG_SOURCE,packNiftPgRows} from '@/lib/nift-pg-filters';
describe('NIFT PG historical ranks explorer',()=>{it('paginates and filters exact round/campus/programme/quota and evidence serial',()=>{
 render(<NiftPgRankExplorer packedRows={packNiftPgRows(niftPgData.records)}/>);
 expect(screen.getByRole('status')).toHaveTextContent('Showing 1–25');
 fireEvent.click(screen.getByRole('button',{name:'Next'}));expect(screen.getByRole('status')).toHaveTextContent('Showing 26');
 fireEvent.change(screen.getByLabelText('NIFT campus'),{target:{value:'NIFT Kannur'}});
 fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'Master of Design'}});
 expect(screen.getByRole('status')).toHaveTextContent('1 matching published rank pair');
 const table=screen.getByRole('table');expect(within(table).getByText('67')).toBeInTheDocument();expect(within(table).getByText('165')).toBeInTheDocument();
 expect(within(table).getByRole('link',{name:/Sr.No 129/})).toHaveAttribute('href',NIFT_PG_SOURCE+'#ORCRGridView');
 fireEvent.change(screen.getByLabelText('Published quota'),{target:{value:'Kerala Quota'}});expect(within(table).getByText('295')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Published round'),{target:{value:'Round 3'}});expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');
});});
