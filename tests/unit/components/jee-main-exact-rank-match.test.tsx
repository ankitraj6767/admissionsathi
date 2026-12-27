// @vitest-environment jsdom
import {afterEach,describe,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {JeeMainRankMatchRows} from '@/components/predictors/jee-main-rank-match-rows';
import {JEE_MAIN_ORCR_SOURCE,parseJeeFilters,queryJeeMainRows,type JeeMainRankRow} from '@/lib/jee-main-round5-ranks';
const programme='Computer Science and Engineering (4 Years, Bachelor of Technology)';
const genderPool='Gender-Neutral';
const filters=parseJeeFilters({scope:'IIIT',programme,quota:'AI',seatType:'OPEN',genderPool});
const rows=queryJeeMainRows(filters).rows;
const props={filters,rows,sourceUrl:JEE_MAIN_ORCR_SOURCE};
const atOrBetter=/At or better than historical closing rank/;
const beyond=/Beyond historical closing rank/;
function rankInput(){return screen.getByLabelText('Your compatible rank (optional)');}
function rankList(){return screen.getByLabelText('Your scorecard rank list');}
function confirmation(){return screen.getByRole('checkbox',{name:/I checked the official eligibility/});}
function chooseRank(value:string,list='Common Rank List'){
    fireEvent.change(rankList(),{target:{value:list}});
    fireEvent.change(rankInput(),{target:{value}});
}
afterEach(cleanup);

describe('JEE Main source-native rank match',()=>{
    it('validates entire input, compares official closing-rank boundary and resets confirmation on every input change',()=>{
        const row=rows.find(r=>r.sourceTableRow===1)!;
        expect(row.closingRankRaw).toBe('8888');
        render(<JeeMainRankMatchRows {...props} rows={[row]}/>);
        expect(confirmation()).toBeDisabled();
        chooseRank('8888');
        expect(screen.queryByText(atOrBetter)).not.toBeInTheDocument();
        fireEvent.click(confirmation());
        expect(screen.getByText(atOrBetter)).toBeInTheDocument();
        for(const value of ['8889','12345678','0008888','8888abc','8888.1','8888'+'0'.repeat(65)]){
            fireEvent.change(rankInput(),{target:{value}});
            expect(confirmation()).not.toBeChecked();
            expect(screen.queryByText(atOrBetter)).not.toBeInTheDocument();
            expect(screen.queryByText(beyond)).not.toBeInTheDocument();
            if(value==='8889'){
                fireEvent.click(confirmation());
                expect(screen.getByText(beyond)).toBeInTheDocument();
            }else{
                expect(rankInput()).toHaveAttribute('aria-invalid','true');
                expect(confirmation()).toBeDisabled();
                expect(screen.getByText(/Malformed or oversized input is not compared/)).toBeInTheDocument();
            }
        }
        fireEvent.change(rankInput(),{target:{value:'8888'}});
        expect(rankInput()).toHaveAttribute('aria-invalid','false');
        expect(screen.queryByText(atOrBetter)).not.toBeInTheDocument();
        fireEvent.click(confirmation());
        expect(screen.getByText(atOrBetter)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button',{name:'Clear personal inputs'}));
        expect(rankInput()).toHaveValue('');
        expect(rankList()).toHaveValue('');
        expect(confirmation()).not.toBeChecked();
    });
    it('requires matching scorecard list and fresh confirmation on rank-list or source scope changes',()=>{
        const {rerender,container}=render(<JeeMainRankMatchRows {...props}/>);
        chooseRank('1','Category rank');
        expect(confirmation()).toBeDisabled();
        expect(screen.getByText(/chosen scorecard rank list does not match/)).toBeInTheDocument();
        expect(screen.queryByText(atOrBetter)).not.toBeInTheDocument();
        chooseRank('1');
        fireEvent.click(confirmation());
        expect(screen.getAllByText(atOrBetter)).toHaveLength(rows.length);
        fireEvent.change(rankList(),{target:{value:'Category rank'}});
        expect(rankInput()).toHaveValue('');
        expect(confirmation()).not.toBeChecked();
        const sc=parseJeeFilters({scope:'IIIT',programme,quota:'AI',seatType:'SC',genderPool});
        const scRows=queryJeeMainRows(sc).rows;
        rerender(<JeeMainRankMatchRows {...props} filters={sc} rows={scRows}/>);
        expect(rankList()).toHaveValue('');
        chooseRank('1','Category rank');
        fireEvent.click(confirmation());
        expect(screen.getAllByText(atOrBetter)).toHaveLength(scRows.length);
        expect(container.querySelector('form')).toBeNull();
        expect(rankInput()).not.toHaveAttribute('name');
        rerender(<JeeMainRankMatchRows {...props} filters={{...sc,genderPool:'Female-only (including Supernumerary)'}}/>);
        expect(rankInput()).toHaveValue('');
        expect(confirmation()).not.toBeChecked();
    });
    it('compares exact rows individually and abstains from incompatible programme/quota/category/pool/institute/scope and rank list',()=>{
        const row=rows[0];
        const mismatches:Partial<JeeMainRankRow>[]=[
            {programme:'Different programme'},{quota:'OS'},{seatType:'SC'},
            {genderPool:'Female-only (including Supernumerary)'},{institute:'Different institute'},
            {scope:'NIT'},{closingRankList:'Category rank'},{closingRankRaw:'123X'},
        ];
        const altered=mismatches.map((m,i)=>({...row,...m,sourceTableRow:100000+i}));
        render(<JeeMainRankMatchRows {...props} filters={{...filters,institute:row.institute}} rows={[row,...altered]}/>);
        chooseRank('1');
        fireEvent.click(confirmation());
        expect(screen.getAllByText(atOrBetter)).toHaveLength(1);
        expect(screen.getAllByText(/No comparison: row is outside/)).toHaveLength(mismatches.length);
        const sourceCards=screen.getAllByRole('listitem');
        expect(within(sourceCards[0]).getByText(atOrBetter)).toBeInTheDocument();
        expect(within(sourceCards[0]).getByRole('link')).toHaveAttribute('href',JEE_MAIN_ORCR_SOURCE);
    });
    it('requires an exact institution for non-All-India quota',()=>{
        const hs=parseJeeFilters({programme,quota:'HS',seatType:'OPEN',genderPool});
        const hsRows=queryJeeMainRows(hs).rows;
        expect(hsRows.length).toBeGreaterThan(0);
        const {rerender}=render(<JeeMainRankMatchRows {...props} filters={hs} rows={hsRows}/>);
        chooseRank('1');
        expect(confirmation()).toBeDisabled();
        expect(screen.getByText(/For HS, OS or special quota, select one exact institution/)).toBeInTheDocument();
        const sameInstitution={...hs,institute:hsRows[0].institute};
        rerender(<JeeMainRankMatchRows {...props} filters={sameInstitution} rows={queryJeeMainRows(sameInstitution).rows}/>);
        chooseRank('1');
        fireEvent.click(confirmation());
        expect(screen.getAllByText(atOrBetter).length).toBeGreaterThan(0);
    });
});
