// @vitest-environment jsdom
import {afterEach,describe,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {DuPgScoreRows} from '@/components/predictors/du-pg-score-rows';
import {DU_PG_SOURCE,DU_PG_BOI,parseDuPgFilters,queryDuPgScores} from '@/lib/du-pg-2026-round1-scores';
const input=()=>screen.getByLabelText(/Your compatible 2026 CUET PG score/);
const confirmation=()=>screen.getByRole('checkbox',{name:/I verified the same 2026 paper code/});
function props(programme:string,category:string){
    const filters=parseDuPgFilters({programme,category});
    const result=queryDuPgScores(filters);
    return {filters,rows:result.rows,sourceTotal:result.total,sourceUrl:DU_PG_SOURCE,boiUrl:DU_PG_BOI};
}
afterEach(cleanup);
describe('DU PG 2026 exact-scope historical score checker',()=>{
    it('keeps C1/C2 and programme paper scope distinct, rejects malformed input and compares only after fresh confirmation',()=>{
        const mca=props('MASTER OF COMPUTER APPLICATION','C1 UR');
        const {rerender,container}=render(<DuPgScoreRows {...mca}/>);
        expect(screen.getByText('MASTER OF COMPUTER APPLICATION · SCQP09 · C1 UR · 2026–27 Round I')).toBeInTheDocument();
        fireEvent.change(input(),{target:{value:'228'}});
        expect(screen.queryByText(/At or above the historical score/)).not.toBeInTheDocument();
        fireEvent.click(confirmation());
        expect(screen.getByText(/At or above the historical score/)).toBeInTheDocument();
        fireEvent.change(input(),{target:{value:'228x'}});
        expect(input()).toHaveValue('228x');expect(input()).toHaveAttribute('aria-invalid','true');
        expect(confirmation()).not.toBeChecked();expect(screen.queryByText(/At or above the historical score/)).not.toBeInTheDocument();
        const econ=props('MASTER OF ARTS (ECONOMICS)','C2 UR');
        rerender(<DuPgScoreRows {...econ}/>);
        expect(input()).toHaveValue('');expect(confirmation()).not.toBeChecked();
        fireEvent.change(input(),{target:{value:'244'}});
        fireEvent.click(confirmation());
        expect(screen.getByText(/At or above the historical score/)).toBeInTheDocument();
        expect(screen.getByText('MASTER OF ARTS (ECONOMICS) · COQP10 · C2 UR · 2026–27 Round I')).toBeInTheDocument();
        expect(input()).not.toHaveAttribute('name');expect(container.querySelector('form')).toBeNull();
    });
    it('checks complete 25-row Political Science pool, permits only historical threshold sorting, withholds toggle for partial rows',()=>{
        const political=props('MASTER OF ARTS (POLITICAL SCIENCE)','C1 UR');
        expect(political.rows).toHaveLength(25);
        const {rerender}=render(<DuPgScoreRows {...political}/>);
        fireEvent.change(input(),{target:{value:'225'}});
        fireEvent.click(confirmation());
        const region=screen.getByRole('region',{name:'Historical score shortlist'});
        expect(within(region).getByText(/All 25 reviewed exact programme\/category rows checked/)).toBeInTheDocument();
        expect(screen.getAllByText(/Below the historical score/)).toHaveLength(24);
        expect(screen.getAllByText(/At or above the historical score/)).toHaveLength(1);
        fireEvent.click(screen.getByRole('button',{name:'At or above (1)'}));
        expect(screen.getAllByRole('listitem')).toHaveLength(1);
        rerender(<DuPgScoreRows {...political} rows={political.rows.slice(0,24)}/>);
        expect(screen.getByText(/Only 24 displayed rows are checked out of 25/)).toBeInTheDocument();
        expect(screen.queryByRole('group',{name:'Historical shortlist rows'})).not.toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(24);
    },15000);
});
