// @vitest-environment jsdom
import {render,screen,fireEvent,within} from '@testing-library/react';
import {describe,it,expect} from 'vitest';
import {JosaaIiitGftiRankExplorer} from '@/components/predictors/josaa-iiit-gfti-rank-explorer';
import {josaaIiitGftiData} from '@/lib/josaa-iiit-gfti-ranks';
import {JOSAA_IIIT_GFTI_SOURCE,packJosaaIiitGftiRows} from '@/lib/josaa-iiit-gfti-filters';
describe('JoSAA IIIT/GFTI CSE explorer',()=>{it('filters source type, institution and quota without mixing tables; source coordinates stay type-scoped',()=>{
 render(<JosaaIiitGftiRankExplorer packedRows={packJosaaIiitGftiRows(josaaIiitGftiData.records)}/>);
 expect(within(screen.getByRole('table')).getAllByRole('row').length).toBeLessThanOrEqual(26);
 fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'Indian Institute of Information Technology Bhagalpur'}});
 expect(within(screen.getByRole('table')).getByText('48416')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/IIIT table · row 1095/})).toHaveAttribute('href',JOSAA_IIIT_GFTI_SOURCE);
 fireEvent.change(screen.getByLabelText('Official institute type'),{target:{value:'GFTI'}});
 expect(screen.getByLabelText('Institute')).toHaveValue('all');
 fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'Birla Institute of Technology, Patna Off-Campus'}});
 expect(within(screen.getByRole('table')).getByText('59171')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Published quota'),{target:{value:'HS'}});
 expect(within(screen.getByRole('table')).getByText('75512')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/GFTI table · row 1192/})).toHaveAttribute('href',JOSAA_IIIT_GFTI_SOURCE);
});});
