// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {JosaaNitRankExplorer} from '@/components/predictors/josaa-nit-rank-explorer';
import {josaaNitData} from '@/lib/josaa-nit-ranks';
import {JOSAA_NIT_SOURCE,JOSAA_NIT_EXTRA_PROGRAMMES,packJosaaNitRows} from '@/lib/josaa-nit-filters';
describe('JoSAA NIT CSE explorer',()=>{it('filters exact institute/seat type/quota and rank list, verifies source table coordinates',()=>{
 render(<JosaaNitRankExplorer packedRows={packJosaaNitRows(josaaNitData.records)}/>);
 expect(within(screen.getByRole('table')).getAllByRole('row').length).toBeLessThanOrEqual(26);
 fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'National Institute of Technology Patna'}});
 const table=screen.getByRole('table');expect(within(table).getByText('17282')).toBeInTheDocument();
 expect(within(table).getByRole('link',{name:/row 2773/})).toHaveAttribute('href',JOSAA_NIT_SOURCE);
 fireEvent.change(screen.getByLabelText('Published quota'),{target:{value:'HS'}});
 expect(within(table).getByText('18862')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Published seat type'),{target:{value:'OBC-NCL'}});
 expect(within(table).getAllByText('Category rank')).toHaveLength(2);
 fireEvent.change(screen.getByLabelText('Published quota'),{target:{value:'JK'}});
 expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');
 fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:JOSAA_NIT_EXTRA_PROGRAMMES[1]}});
 expect(screen.getByLabelText('Institute')).toHaveValue('all');
 expect(within(screen.getByLabelText('Institute')).getAllByRole('option')).toHaveLength(3);
 fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'National Institute of Technology Patna'}});
 expect(within(screen.getByRole('table')).getByText('27263')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/row 2828/})).toHaveAttribute('href',JOSAA_NIT_SOURCE);
});});
