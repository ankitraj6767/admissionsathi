// @vitest-environment jsdom
import {afterEach,describe,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {ClatRankSummaryRows} from '@/components/predictors/clat-rank-summary-rows';
import {ClatPgRankSummaryRows} from '@/components/predictors/clat-pg-rank-summary-rows';
import {DuCuetScoreRows} from '@/components/predictors/du-cuet-score-rows';
import {downloadHistoricalCsv} from '@/lib/historical-shortlist-csv';
import * as ug from '@/lib/clat-historical-ranks';
import * as pg from '@/lib/clat-pg-historical-ranks';
import {queryDuScores,parseDuFilters,DU_ROUND_ONE_SOURCE} from '@/lib/du-cuet-historical-scores';
vi.mock('@/lib/historical-shortlist-csv',async importOriginal=>{
    const original=await importOriginal<typeof import('@/lib/historical-shortlist-csv')>();
    return {...original,downloadHistoricalCsv:vi.fn(()=>true)};
});
afterEach(()=>{cleanup();vi.clearAllMocks();});
const general='vertical|General (General)';
const download=()=>screen.queryByRole('button',{name:/Download full reviewed pool CSV/});
const rows=(csv:string)=>csv.split('\r\n').filter(Boolean).length;
const clatRank=()=>screen.getByLabelText(/Your compatible AIR/);
const airConfirm=()=>screen.getByRole('checkbox',{name:/I checked that my AIR/});
describe('local historical CLAT and DU export controls',()=>{
    it.each([['UG',ClatRankSummaryRows,ug,37,23],['PG',ClatPgRankSummaryRows,pg,26,13]] as const)(
        'requires explicit valid AIR confirmation, exports all %s rows even showing matches only, and revokes on input change',(_,Component,source,total,matches)=>{
            const result=source.queryClatRows(source.parseClatFilters({reservation:general}));
            const {container}=render(<Component rows={result.rows} sourceTotal={result.total} reservation={general} entryId={null}/>);
            expect(download()).not.toBeInTheDocument();
            fireEvent.change(clatRank(),{target:{value:'1000'}});
            expect(download()).not.toBeInTheDocument();expect(airConfirm()).not.toBeChecked();
            fireEvent.click(airConfirm());
            expect(download()).toHaveAccessibleDescription(/entered score or rank is not included/);
            expect(downloadHistoricalCsv).not.toHaveBeenCalled();
            fireEvent.click(screen.getByRole('button',{name:'At or better ('+matches+')'}));
            expect(screen.getAllByRole('listitem')).toHaveLength(matches);
            fireEvent.click(download()!);
            const [csv,filename]=vi.mocked(downloadHistoricalCsv).mock.calls[0];
            expect(rows(csv)).toBe(total+1);expect(filename).toMatch(/clat-(ug|pg)-2026-round1/);
            expect(container.querySelector('form')).toBeNull();
            fireEvent.change(clatRank(),{target:{value:'1001'}});
            expect(download()).not.toBeInTheDocument();expect(airConfirm()).not.toBeChecked();
            fireEvent.change(clatRank(),{target:{value:'12345678'}});
            expect(download()).not.toBeInTheDocument();
        },15000);
    it('CLAT category rank export requires single programme confirmation; partial/mixed scope cannot export',()=>{
        const r=ug.queryClatRows(ug.parseClatFilters({reservation:general,programme:'1'}));
        const props={rows:r.rows,sourceTotal:r.total,reservation:general,entryId:1};
        const {rerender}=render(<ClatRankSummaryRows {...props}/>);
        fireEvent.change(screen.getByLabelText('Choose exact rank type'),{target:{value:'categoryRank'}});
        fireEvent.change(screen.getByLabelText(/Your compatible exact category rank/),{target:{value:'1'}});
        expect(download()).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('checkbox',{name:/same category-rank list/}));
        fireEvent.click(download()!);
        expect(vi.mocked(downloadHistoricalCsv).mock.calls[0][0]).toContain('Exact programme/list category rank');
        rerender(<ClatRankSummaryRows {...props} sourceTotal={2}/>);
        expect(download()).not.toBeInTheDocument();
        rerender(<ClatRankSummaryRows {...props} rows={[{...r.rows[0],sourceUrl:r.rows[0].sourceUrl+'?token=private'}]}/>);
        expect(download()).not.toBeInTheDocument();
    });
    it('DU exact confirmation exports all 55 records including blanks under match filter, and resets on new score/category',()=>{
        const propsFor=(category:string)=>{
            const f=parseDuFilters({programme:'B.Com. (Hons.)',category});
            const r=queryDuScores(f);
            return {rows:r.rows,sourceTotal:r.total,programme:f.programme,category:f.category,sourceUrl:DU_ROUND_ONE_SOURCE};
        };
        const props=propsFor('SIKH');const {rerender,container}=render(<DuCuetScoreRows {...props}/>);
        const input=()=>screen.getByLabelText(/Your exact programme-specific CUET score/);
        fireEvent.change(input(),{target:{value:'700'}});
        expect(download()).not.toBeInTheDocument();fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByRole('button',{name:'At or above (4)'}));
        expect(screen.getAllByRole('listitem')).toHaveLength(4);
        expect(downloadHistoricalCsv).not.toHaveBeenCalled();
        fireEvent.click(download()!);
        const [csv,filename]=vi.mocked(downloadHistoricalCsv).mock.calls[0];
        expect(rows(csv)).toBe(56);expect(csv.match(/No comparison: source cell blank/g)).toHaveLength(51);
        expect(filename).toContain('du-cuet-ug-2026-round1');expect(container.querySelector('form')).toBeNull();
        fireEvent.change(input(),{target:{value:'701'}});
        expect(download()).not.toBeInTheDocument();expect(screen.getByRole('checkbox')).not.toBeChecked();
        rerender(<DuCuetScoreRows {...propsFor('UR')}/>);
        expect(input()).toHaveValue('');expect(download()).not.toBeInTheDocument();
        rerender(<DuCuetScoreRows {...props} rows={props.rows.slice(0,24)}/>);
        fireEvent.change(input(),{target:{value:'700'}});fireEvent.click(screen.getByRole('checkbox'));
        expect(download()).not.toBeInTheDocument();
    },15000);
});
