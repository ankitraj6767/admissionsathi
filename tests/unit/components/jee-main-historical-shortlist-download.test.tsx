// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {JeeMainRankMatchRows} from '@/components/predictors/jee-main-rank-match-rows';
import {JEE_MAIN_ORCR_SOURCE,parseJeeFilters,queryJeeMainRows} from '@/lib/jee-main-round5-ranks';
import {downloadJeeHistoricalShortlistCsv} from '@/lib/jee-main-historical-shortlist-csv';

vi.mock('@/lib/jee-main-historical-shortlist-csv',async importOriginal=>{
    const original=await importOriginal<typeof import('@/lib/jee-main-historical-shortlist-csv')>();
    return {...original,downloadJeeHistoricalShortlistCsv:vi.fn(()=>true)};
});
const programme='Computer Science and Engineering (4 Years, Bachelor of Technology)';
const filters=parseJeeFilters({programme,quota:'AI',seatType:'OPEN',genderPool:'Gender-Neutral'});
const result=queryJeeMainRows(filters);
const props={rows:result.rows,filters,sourceUrl:JEE_MAIN_ORCR_SOURCE,sourceTotal:result.total};
const download=()=>screen.queryByRole('button',{name:/Download full reviewed pool CSV/});
const rank=()=>screen.getByLabelText('Your compatible rank (optional)');
const confirmation=()=>screen.getByRole('checkbox',{name:/I checked the official eligibility/});
function confirm(){
    fireEvent.change(screen.getByLabelText('Your scorecard rank list'),{target:{value:'Common Rank List'}});
    fireEvent.change(rank(),{target:{value:'30000'}});
    fireEvent.click(confirmation());
}
afterEach(()=>{cleanup();vi.clearAllMocks();});
describe('Historical shortlist no-login CSV control',()=>{
    it('exports the entire 19-row official pool on an explicit click even when 11 matches shown; edits revoke authorization',()=>{
        const {container}=render(<JeeMainRankMatchRows {...props}/>);
        expect(download()).not.toBeInTheDocument();
        confirm();
        expect(download()).toBeInTheDocument();
        expect(download()).toHaveAccessibleDescription(/Your entered rank is not included/);
        expect(downloadJeeHistoricalShortlistCsv).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button',{name:'At or better (11)'}));
        expect(screen.getAllByRole('listitem')).toHaveLength(11);
        fireEvent.click(download()!);
        const csv=vi.mocked(downloadJeeHistoricalShortlistCsv).mock.calls[0][0];
        expect(csv.split('\r\n').filter(Boolean)).toHaveLength(20);
        expect(csv).not.toContain('"30000"');
        expect(screen.getByText('Historical source CSV download started.')).toBeInTheDocument();
        expect(container.querySelector('form')).toBeNull();
        fireEvent.change(rank(),{target:{value:'50000'}});
        expect(download()).not.toBeInTheDocument();expect(confirmation()).not.toBeChecked();
        fireEvent.click(confirmation());
        fireEvent.click(download()!);
        const next=vi.mocked(downloadJeeHistoricalShortlistCsv).mock.calls[1][0];
        expect(next.match(/At or better than historical closing rank/g)).toHaveLength(5);
        expect(next).not.toContain('"50000"');
        fireEvent.click(screen.getByRole('button',{name:'Clear personal inputs'}));
        expect(download()).not.toBeInTheDocument();
    },15000);
    it('withholds CSV for page subsets, mixed source rows and unsafe source URL',()=>{
        const {rerender}=render(<JeeMainRankMatchRows {...props} sourceTotal={25}/>);
        confirm();
        expect(download()).not.toBeInTheDocument();
        const mixed={...result.rows[0],quota:'OS' as const};
        rerender(<JeeMainRankMatchRows {...props} rows={[mixed,...result.rows.slice(1)]}/>);
        expect(download()).not.toBeInTheDocument();
        rerender(<JeeMainRankMatchRows {...props} sourceUrl={JEE_MAIN_ORCR_SOURCE+'?token=private'}/>);
        confirm();
        expect(download()).not.toBeInTheDocument();
        expect(downloadJeeHistoricalShortlistCsv).not.toHaveBeenCalled();
    });
});
