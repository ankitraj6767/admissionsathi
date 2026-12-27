// @vitest-environment jsdom
import {afterEach,describe,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {ClatRankSummaryRows} from '@/components/predictors/clat-rank-summary-rows';
import {ClatPgRankSummaryRows} from '@/components/predictors/clat-pg-rank-summary-rows';
import {DuCuetScoreRows} from '@/components/predictors/du-cuet-score-rows';
import * as ug from '@/lib/clat-historical-ranks';
import * as pg from '@/lib/clat-pg-historical-ranks';
import {queryDuScores,parseDuFilters,DU_ROUND_ONE_SOURCE} from '@/lib/du-cuet-historical-scores';
import type {DuCategory} from '@/lib/du-cuet-historical-scores';

afterEach(cleanup);
const general='vertical|General (General)';
const clatMatch=/At or better than historical cutoff/;
const duMatch=/At or above the historical score/;
const summary=()=>screen.getByRole('region',{name:'Your historical shortlist'});
function count(label:string,value:number){
    expect(within(summary()).getByText(label,{exact:true}).parentElement).toHaveTextContent(String(value));
}
describe('CLAT historical exact scopes',()=>{
    it.each([
        ['UG',ClatRankSummaryRows,ug,37,23,14],
        ['PG',ClatPgRankSummaryRows,pg,26,13,13],
    ] as const)('checks all %s General AIR source lists and offers a local threshold filter',(_,Component,source,total,matches,beyond)=>{
        const result=source.queryClatRows(source.parseClatFilters({reservation:general}));
        expect(result.rows).toHaveLength(total);
        const {container}=render(<Component rows={result.rows} sourceTotal={result.total} reservation={general} entryId={null}/>);
        expect(screen.getByRole('option',{name:/Exact reservation category rank/})).toBeDisabled();
        fireEvent.change(screen.getByLabelText(/Your compatible AIR/),{target:{value:'1000'}});
        expect(within(summary()).getByText(new RegExp('All '+total+' reviewed rows'))).toBeInTheDocument();
        count('Reviewed pool rows',total);count('At or better',matches);count('Beyond cutoff',beyond);count('No comparison',0);
        expect(screen.getAllByText(clatMatch)).toHaveLength(matches);
        fireEvent.click(screen.getByRole('button',{name:'At or better ('+matches+')'}));
        expect(screen.getAllByRole('listitem')).toHaveLength(matches);
        expect(screen.getByRole('button',{name:'At or better ('+matches+')'})).toHaveAttribute('aria-pressed','true');
        const rank=screen.getByLabelText(/Your compatible AIR/);
        expect(rank).not.toHaveAttribute('name');expect(container.querySelector('form')).toBeNull();
        fireEvent.change(rank,{target:{value:'1001'}});
        expect(screen.getAllByRole('listitem')).toHaveLength(total);
        expect(screen.getByRole('button',{name:'All reviewed rows ('+total+')'})).toHaveAttribute('aria-pressed','true');
    });
    it('counts all UG Women deemed-fulfilled and PG PWD markers as abstentions, not thresholds',()=>{
        const women='horizontal|Women (W)';
        const wg=ug.queryClatRows(ug.parseClatFilters({reservation:women}));
        const {rerender}=render(<ClatRankSummaryRows rows={wg.rows} sourceTotal={wg.total} reservation={women} entryId={null}/>);
        fireEvent.change(screen.getByLabelText(/Your compatible AIR/),{target:{value:'1000'}});
        count('At or better',0);count('Beyond cutoff',0);count('No comparison',17);
        expect(screen.getAllByText('** (deemed fulfilled)')).toHaveLength(34);
        fireEvent.click(screen.getByRole('button',{name:'At or better (0)'}));
        expect(screen.getByText(/No reviewed numeric cutoff meets/)).toBeInTheDocument();
        expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button',{name:'All reviewed rows (17)'}));
        expect(screen.getAllByRole('listitem')).toHaveLength(17);
        const pwd='horizontal|Person With Disability (PWD)';
        const pp=pg.queryClatRows(pg.parseClatFilters({reservation:pwd}));
        rerender(<ClatPgRankSummaryRows rows={pp.rows} sourceTotal={pp.total} reservation={pwd} entryId={null}/>);
        fireEvent.change(screen.getByLabelText(/Your compatible AIR/),{target:{value:'1000'}});
        count('At or better',21);count('Beyond cutoff',0);count('No comparison',3);
    });
    it('withholds complete shortlist for partial or mixed rows and preserves category confirmation',()=>{
        const result=ug.queryClatRows(ug.parseClatFilters({reservation:general}));
        const {rerender}=render(<ClatRankSummaryRows rows={result.rows.slice(0,24)} sourceTotal={result.total} reservation={general} entryId={null}/>);
        fireEvent.change(screen.getByLabelText(/Your compatible AIR/),{target:{value:'1000'}});
        expect(screen.getByText(/Only 24 displayed rows are checked; the server returned 37/)).toBeInTheDocument();
        expect(screen.queryByRole('group',{name:'Historical shortlist rows'})).not.toBeInTheDocument();
        const row=result.rows[0];
        rerender(<ClatRankSummaryRows rows={[row,{...row,entryId:99,reservation:'Other category'}]} sourceTotal={2} reservation={general} entryId={null}/>);
        expect(screen.getByText(/displayed rows do not establish a unique, exact source pool/)).toBeInTheDocument();
        expect(screen.queryByRole('group',{name:'Historical shortlist rows'})).not.toBeInTheDocument();
        rerender(<ClatRankSummaryRows rows={[row]} sourceTotal={1} reservation={general} entryId={row.entryId}/>);
        fireEvent.change(screen.getByLabelText('Choose exact rank type'),{target:{value:'categoryRank'}});
        fireEvent.change(screen.getByLabelText(/Your compatible exact category rank/),{target:{value:'1'}});
        expect(screen.queryByRole('region',{name:'Your historical shortlist'})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('checkbox'));
        count('At or better',1);
    });
});
describe('DU CUET exact programme shortlist',()=>{
    const programme='B.Com. (Hons.)';
    function props(category:DuCategory){
        const result=queryDuScores(parseDuFilters({programme,category}));
        return {programme,category,rows:result.rows,sourceTotal:result.total,sourceUrl:DU_ROUND_ONE_SOURCE};
    }
    function enterScore(){
        const input=screen.getByLabelText(/Your exact programme-specific CUET score/);
        fireEvent.change(input,{target:{value:'700'}});
        expect(screen.queryByRole('region',{name:'Your historical shortlist'})).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('checkbox'));
    }
    it.each([['UR',14,41,0],['OBC-NCL',37,13,5],['SIKH',4,0,51]] as const)('uses complete 55-row %s scope with no blank-cell substitution',(category,matches,beyond,abstained)=>{
        const exact=props(category);
        expect(exact.rows).toHaveLength(55);
        render(<DuCuetScoreRows {...exact}/>);
        enterScore();
        count('Reviewed pool rows',55);count('At or above',matches);count('Below score',beyond);count('No comparison',abstained);
        expect(screen.getAllByText(duMatch)).toHaveLength(matches);
        expect(screen.queryAllByText(/No comparison: source cell is blank/)).toHaveLength(abstained);
        fireEvent.click(screen.getByRole('button',{name:'At or above ('+matches+')'}));
        expect(screen.getAllByRole('listitem')).toHaveLength(matches);
        fireEvent.change(screen.getByLabelText(/Your exact programme-specific CUET score/),{target:{value:'700.0001'}});
        expect(screen.getByRole('checkbox')).not.toBeChecked();
        expect(screen.queryByRole('group',{name:'Historical shortlist rows'})).not.toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(55);
    },15000);
    it('fails closed on incomplete pool and resets when college/programme filter changes',()=>{
        const exact=props('UR');
        const {rerender}=render(<DuCuetScoreRows {...exact} rows={exact.rows.slice(0,24)}/>);
        enterScore();
        expect(screen.getByText(/Only 24 displayed rows are checked; the server returned 55/)).toBeInTheDocument();
        expect(screen.queryByRole('group',{name:'Historical shortlist rows'})).not.toBeInTheDocument();
        const collegeFilter=exact.rows[0].college;
        rerender(<DuCuetScoreRows {...exact} rows={[exact.rows[0]]} collegeFilter={collegeFilter} sourceTotal={1}/>);
        expect(screen.getByLabelText(/Your exact programme-specific CUET score/)).toHaveValue('');
        expect(screen.getByRole('checkbox')).not.toBeChecked();
        enterScore();
        count('Reviewed pool rows',1);
    });
});
