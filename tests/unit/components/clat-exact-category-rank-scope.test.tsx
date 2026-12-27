// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,describe,expect,it} from 'vitest';
import {ClatRankSummaryRows} from '@/components/predictors/clat-rank-summary-rows';
import {ClatPgRankSummaryRows} from '@/components/predictors/clat-pg-rank-summary-rows';
import type {ClatRankRow} from '@/lib/clat-historical-ranks';
const reservation='vertical|General (General)';
const row:ClatRankRow={entryId:1,programme:'Exact source programme A',reservation:'General (General)',type:'vertical',seats:12,air:'150',categoryRank:'100',sourceUrl:'https://example.edu/official.pdf',sourcePage:3};
const second={...row,entryId:2,programme:'Exact source programme B',air:'250',categoryRank:'140'};
const matched='At or better than historical cutoff';
afterEach(cleanup);
describe('CLAT category-rank local comparison scope',()=>{
    it.each([['UG',ClatRankSummaryRows],['PG',ClatPgRankSummaryRows]] as const)('disables category rank across multiple programme lists and leaves matching AIR available (%s)',(_,Component)=>{
        const {container}=render(<Component rows={[row,second]} sourceTotal={2} reservation={reservation} entryId={null}/>);
        expect(screen.getByRole('option',{name:/Exact reservation category rank/})).toBeDisabled();
        expect(screen.getByText(/Category rank comparison requires one exact/)).toBeInTheDocument();
        expect(screen.getByText('100')).toBeInTheDocument();
        expect(screen.getByText('140')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(/Your compatible AIR/),{target:{value:'1'}});
        expect(screen.getAllByText(matched)).toHaveLength(2);
        expect(container.querySelector('form')).toBeNull();
        expect(screen.getByLabelText(/Your compatible AIR/)).not.toHaveAttribute('name');
    });
    it.each([['UG',ClatRankSummaryRows],['PG',ClatPgRankSummaryRows]] as const)('requires exact selected programme plus explicit matching basis; remounts state when list/reservation changes (%s)',(_,Component)=>{
        const {rerender}=render(<Component rows={[row]} sourceTotal={1} reservation={reservation} entryId={1}/>);
        fireEvent.change(screen.getByLabelText('Choose exact rank type'),{target:{value:'categoryRank'}});
        fireEvent.change(screen.getByLabelText(/Your compatible exact category rank/),{target:{value:'1'}});
        expect(screen.queryByText(matched)).not.toBeInTheDocument();
        expect(screen.getByText(/Confirm the same rank basis/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('checkbox',{name:/I checked the issuer source/}));
        expect(screen.getByText(matched)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('checkbox',{name:/I checked the issuer source/}));
        expect(screen.queryByText(matched)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('checkbox',{name:/I checked the issuer source/}));
        rerender(<Component rows={[second]} sourceTotal={1} reservation={reservation} entryId={2}/>);
        expect(screen.getByLabelText('Choose exact rank type')).toHaveValue('air');
        expect(screen.getByLabelText(/Your compatible AIR/)).toHaveValue('');
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
        expect(screen.queryByText(matched)).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText(/Your compatible AIR/),{target:{value:'1'}});
        rerender(<Component rows={[]} sourceTotal={0} reservation="vertical|Scheduled Caste (SC)" entryId={2}/>);
        expect(screen.getByLabelText(/Your compatible AIR/)).toHaveValue('');
    });
    it('never compares a different programme/reservation row in a selected scope and preserves source markers',()=>{
        render(<ClatRankSummaryRows rows={[row,second,{...row,entryId:3,air:'**',categoryRank:'-'}]} sourceTotal={3} reservation={reservation} entryId={1}/>);
        fireEvent.change(screen.getByLabelText('Choose exact rank type'),{target:{value:'categoryRank'}});
        fireEvent.change(screen.getByLabelText(/Your compatible exact category rank/),{target:{value:'1'}});
        fireEvent.click(screen.getByRole('checkbox',{name:/I checked the issuer source/}));
        expect(screen.getAllByText(matched)).toHaveLength(1);
        const secondCard=screen.getByRole('heading',{name:second.programme}).closest('li')!;
        expect(within(secondCard).queryByText(matched)).not.toBeInTheDocument();
        expect(screen.getByText('** (deemed fulfilled)')).toBeInTheDocument();
        expect(screen.getByText('— (issuer dash)')).toBeInTheDocument();
    });
});
