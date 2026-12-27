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
 expect(screen.getByLabelText('Institute')).toHaveValue('Indian Institute of Information Technology Bhagalpur');
 expect(within(screen.getByLabelText('Institute')).getByRole('option',{name:/Bhagalpur \(not in selected extract\)/})).toHaveProperty('selected',true);
 expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');
 fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'Birla Institute of Technology, Patna Off-Campus'}});
 expect(within(screen.getByRole('table')).getByText('59171')).toBeInTheDocument();
 fireEvent.change(screen.getByLabelText('Published quota'),{target:{value:'HS'}});
 expect(within(screen.getByRole('table')).getByText('75512')).toBeInTheDocument();
 expect(within(screen.getByRole('table')).getByRole('link',{name:/GFTI table · row 1192/})).toHaveAttribute('href',JOSAA_IIIT_GFTI_SOURCE);
});});

it('filters a new exact ECE programme, preserves Bhagalpur source row and narrows EE quota',()=>{render(<JosaaIiitGftiRankExplorer packedRows={packJosaaIiitGftiRows(josaaIiitGftiData.records)}/>);fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'Electronics and Communication Engineering (4 Years, Bachelor of Technology)'}});fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'Indian Institute of Information Technology Bhagalpur'}});expect(within(screen.getByRole('table')).getByText('52650')).toBeInTheDocument();expect(within(screen.getByRole('table')).getByRole('link',{name:/IIIT table · row 1108/})).toHaveAttribute('href',JOSAA_IIIT_GFTI_SOURCE);fireEvent.change(screen.getByLabelText('Official institute type'),{target:{value:'GFTI'}});fireEvent.change(screen.getByLabelText('Published programme'),{target:{value:'Electrical Engineering (4 Years, Bachelor of Technology)'}});expect(screen.getByLabelText('Published quota')).toHaveValue('AI');expect(within(screen.getByLabelText('Published quota')).getByRole('option',{name:'AI (not in selected extract)'})).toHaveProperty('selected',true);expect(screen.getByRole('status')).toHaveTextContent('0 matching published rank pairs');expect(screen.queryByRole('table')).not.toBeInTheDocument();fireEvent.change(screen.getByLabelText('Published quota'),{target:{value:'OS'}});fireEvent.change(screen.getByLabelText('Institute'),{target:{value:'all'}});expect(screen.getByRole('table')).toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Reset filters'}));expect(screen.getByLabelText('Official institute type')).toHaveValue('IIIT');expect(screen.getByLabelText('Published quota')).toHaveValue('AI');});
