// @vitest-environment jsdom
import {afterEach,describe,expect,it} from 'vitest';
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {JeeMainRankMatchRows} from '@/components/predictors/jee-main-rank-match-rows';
import {JEE_MAIN_ORCR_SOURCE,parseJeeFilters,queryJeeMainRows,type JeeMainRankRow} from '@/lib/jee-main-round5-ranks';
const programme='Computer Science and Engineering (4 Years, Bachelor of Technology)';
const genderPool='Gender-Neutral';
const filters=parseJeeFilters({scope:'IIIT',programme,quota:'AI',seatType:'OPEN',genderPool});
const rows=queryJeeMainRows(filters).rows;
const props={filters,rows,sourceUrl:JEE_MAIN_ORCR_SOURCE,sourceTotal:rows.length};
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
        render(<JeeMainRankMatchRows {...props} rows={[row]} sourceTotal={1}/>);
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
    },15000);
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
        rerender(<JeeMainRankMatchRows {...props} filters={sc} rows={scRows} sourceTotal={scRows.length}/>);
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
        render(<JeeMainRankMatchRows {...props} filters={{...filters,institute:row.institute}} rows={[row,...altered]} sourceTotal={altered.length+1}/>);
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
        const {rerender}=render(<JeeMainRankMatchRows {...props} filters={hs} rows={hsRows} sourceTotal={queryJeeMainRows(hs).total}/>);
        chooseRank('1');
        expect(confirmation()).toBeDisabled();
        expect(screen.getByText(/For HS, OS or special quota, select one exact institution/)).toBeInTheDocument();
        const sameInstitution={...hs,institute:hsRows[0].institute};
        rerender(<JeeMainRankMatchRows {...props} filters={sameInstitution} rows={queryJeeMainRows(sameInstitution).rows} sourceTotal={queryJeeMainRows(sameInstitution).total}/>);
        chooseRank('1');
        fireEvent.click(confirmation());
        expect(screen.getAllByText(atOrBetter).length).toBeGreaterThan(0);
    });
});

describe('Full reviewed historical shortlist',()=>{
    const allFilters=parseJeeFilters({programme,quota:'AI',seatType:'OPEN',genderPool});
    const allSource=queryJeeMainRows(allFilters);
    const allProps={filters:allFilters,rows:allSource.rows,sourceUrl:JEE_MAIN_ORCR_SOURCE,sourceTotal:allSource.total};
    it('checks the entire 19-row actual CSE AI pool and toggles only historical threshold matches locally',()=>{
        expect(allSource.total).toBe(19);
        const {container}=render(<JeeMainRankMatchRows {...allProps}/>);
        chooseRank('30000');
        expect(screen.queryByRole('heading',{name:'Your historical college shortlist'})).not.toBeInTheDocument();
        fireEvent.click(confirmation());
        const summary=screen.getByRole('region',{name:'Your historical college shortlist'});
        expect(within(summary).getByText(/All 19 reviewed rows/)).toBeInTheDocument();
        expect(within(summary).getByText('At or better').parentElement).toHaveTextContent('11');
        expect(within(summary).getByText('Beyond cutoff').parentElement).toHaveTextContent('8');
        expect(within(summary).getByText('No comparison').parentElement).toHaveTextContent('0');
        expect(screen.getAllByText(atOrBetter)).toHaveLength(11);
        expect(screen.getAllByText(beyond)).toHaveLength(8);
        const toggle=screen.getByRole('button',{name:'At or better (11)'});
        fireEvent.click(toggle);
        expect(toggle).toHaveAttribute('aria-pressed','true');
        expect(screen.getAllByRole('listitem')).toHaveLength(11);
        expect(screen.queryByText(beyond)).not.toBeInTheDocument();
        expect(container.querySelector('form')).toBeNull();
        expect(rankInput()).not.toHaveAttribute('name');
        fireEvent.click(screen.getByRole('button',{name:'All reviewed rows (19)'}));
        expect(screen.getAllByRole('listitem')).toHaveLength(19);
        fireEvent.click(toggle);
        fireEvent.change(rankInput(),{target:{value:'50000'}});
        expect(screen.queryByRole('heading',{name:'Your historical college shortlist'})).not.toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(19);
        fireEvent.click(confirmation());
        expect(screen.getAllByText(atOrBetter)).toHaveLength(5);
        expect(screen.getAllByText(beyond)).toHaveLength(14);
        expect(screen.getByRole('button',{name:'All reviewed rows (19)'})).toHaveAttribute('aria-pressed','true');
    });
    it('offers a truthful zero-match state with all source rows still available',()=>{
        render(<JeeMainRankMatchRows {...allProps}/>);
        chooseRank('9999999');
        fireEvent.click(confirmation());
        expect(screen.queryByText(atOrBetter)).not.toBeInTheDocument();
        expect(screen.getAllByText(beyond)).toHaveLength(19);
        fireEvent.click(screen.getByRole('button',{name:'At or better (0)'}));
        expect(screen.getByText(/No reviewed closing rank meets this historical threshold/)).toBeInTheDocument();
        expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button',{name:'All reviewed rows (19)'}));
        expect(screen.getAllByRole('listitem')).toHaveLength(19);
    });
    it('refuses a full shortlist or match-only toggle when the server count exceeds the displayed records',()=>{
        render(<JeeMainRankMatchRows {...allProps} sourceTotal={25}/>);
        chooseRank('30000');
        fireEvent.click(confirmation());
        expect(screen.queryByRole('heading',{name:'Your historical college shortlist'})).not.toBeInTheDocument();
        expect(screen.getByText(/Only 19 displayed rows are checked; the server returned 25 matching source records/)).toBeInTheDocument();
        expect(screen.queryByRole('group',{name:'Historical shortlist rows'})).not.toBeInTheDocument();
        expect(screen.getAllByRole('listitem')).toHaveLength(19);
    });
    it('does not label a mixed/disputed source list as a full pool even when its count matches',()=>{
        const first=allSource.rows[0];
        const corrupted={...first,quota:'HS' as const,sourceTableRow:10000};
        render(<JeeMainRankMatchRows {...allProps} rows={[...allSource.rows.slice(1),corrupted]}/>);
        chooseRank('1');
        fireEvent.click(confirmation());
        expect(screen.queryByRole('heading',{name:'Your historical college shortlist'})).not.toBeInTheDocument();
        expect(screen.getAllByText(atOrBetter)).toHaveLength(18);
        expect(screen.getAllByText(/No comparison: row is outside/)).toHaveLength(1);
        expect(screen.queryByRole('group',{name:'Historical shortlist rows'})).not.toBeInTheDocument();
    });
});
