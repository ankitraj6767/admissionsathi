// @vitest-environment jsdom
import { fireEvent, render, screen, cleanup, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import ScorePage from '@/app/(public)/neet-ug-score-evidence/page';
import UgPage from '@/app/(public)/neet-ug-mcc-historical-ranks/page';
import PgPage from '@/app/(public)/neet-pg-mcc-historical-ranks/page';
import { parseMccUgFilters, queryMccUgRows } from '@/lib/mcc-neetug-round1-ranks';
import { parseMccPgFilters, queryMccPgRows } from '@/lib/mcc-neetpg-round1-ranks';
import { MccNeetUgRankRows } from '@/components/predictors/mcc-neetug-rank-rows';
import { MccNeetPgRankRows } from '@/components/predictors/mcc-neetpg-rank-rows';

vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:{href:string;children:React.ReactNode})=><a href={href}>{children}</a>}));
vi.mock('@/lib/seo/metadata',()=>({buildMetadata:()=>({})}));
afterEach(cleanup);

describe('NEET UG official evidence entry point',()=>{
    it('shows the identical historical envelope per band and direct issuer page',()=>{
        render(<ScorePage/>);
        const input=screen.getByLabelText('Marks out of 720');
        for(const mark of ['600','649']){
            fireEvent.change(input,{target:{value:mark}});
            expect(screen.getByRole('status')).toHaveTextContent('1,493–10,160');
            expect(screen.getByRole('status')).toHaveTextContent('Every whole mark from 600 to 649');
            expect(screen.getByRole('status')).toHaveTextContent('if ranked');
        }
        expect(screen.getByRole('link',{name:/NTA score counts/})).toHaveAttribute('href',expect.stringMatching(/#page=2$/));
        fireEvent.change(input,{target:{value:'650'}});
        expect(screen.getByRole('status')).toHaveTextContent('139–1,492');
        expect(screen.getByRole('status')).toHaveTextContent('650 to 690');
    });
    it('never interprets a malformed prefix as a valid score',()=>{
        render(<ScorePage/>);
        const input=screen.getByLabelText('Marks out of 720');
        for(const invalid of ['7150','600.5','721','1e2','-500','715'+'0'.repeat(70)]){
            fireEvent.change(input,{target:{value:invalid}});
            expect(input).toHaveAttribute('aria-invalid','true');
            expect(screen.getByRole('status')).toHaveTextContent('Enter whole-number marks');
            expect(screen.getByRole('status')).not.toHaveTextContent('Historical AIR bounds');
        }
        for(const unsupported of ['499','716','720']){
            fireEvent.change(input,{target:{value:unsupported}});
            expect(screen.getByRole('status')).toHaveTextContent('No supported historical rank envelope');
        }
    });
});

const ugFirst=queryMccUgRows(parseMccUgFilters({})).rows[0];
const pgFirst=queryMccPgRows(parseMccPgFilters({})).rows[0];
const cases=[
    {name:'UG',Page:UgPage,Rows:MccNeetUgRankRows,parse:parseMccUgFilters,query:queryMccUgRows,first:ugFirst},
    {name:'PG',Page:PgPage,Rows:MccNeetPgRankRows,parse:parseMccPgFilters,query:queryMccPgRows,first:pgFirst},
];
describe.each(cases)('NEET $name official MCC comparator entry point',({Page,Rows,parse,query,first})=>{
    const scope={quota:first.quota,programme:first.programme,category:first.allottedCategory};
    const filters={...scope,q:first.institution.slice(0,48)};
    it('requires exact scope and explicit rank-list confirmation, then rejects malformed input',async()=>{
        render(await Page({searchParams:Promise.resolve(filters)}));
        const input=screen.getByLabelText(/Your compatible/);
        const confirm=screen.getByRole('checkbox',{name:/I confirm my rank/});
        fireEvent.change(input,{target:{value:'1'}});
        expect(screen.queryByText('At or better than the last observed rank')).not.toBeInTheDocument();
        fireEvent.click(confirm);
        expect(screen.getAllByText('At or better than the last observed rank').length).toBeGreaterThan(0);
        fireEvent.change(input,{target:{value:'10000000'}});
        expect(input).toHaveValue('10000000');
        expect(screen.queryByText('At or better than the last observed rank')).not.toBeInTheDocument();
        expect(screen.queryByText('Beyond the last observed rank')).not.toBeInTheDocument();
        expect(input).toHaveAttribute('aria-invalid','true');
        fireEvent.change(input,{target:{value:'9999999'}});
        expect(screen.getAllByText('Beyond the last observed rank').length).toBeGreaterThan(0);
        fireEvent.click(confirm);
        expect(screen.queryByText('Beyond the last observed rank')).not.toBeInTheDocument();
    });
    it('does not render comparison on partial/repeated filters or mismatched server rows', async()=>{
        const {rerender}=render(await Page({searchParams:Promise.resolve({quota:scope.quota})}));
        expect(screen.queryByLabelText(/Your compatible/)).not.toBeInTheDocument();
        rerender(await Page({searchParams:Promise.resolve({...scope,quota:[scope.quota,scope.quota]})}));
        expect(screen.getByRole('alert')).toHaveTextContent('unrecognised or repeated');
        rerender(<Rows scope={{...scope,category:'mismatch'}} rows={query(parse(filters)).rows} sourceUrl="https://mcc.nic.in/" pageInfo={{...query(parse(filters)),search:filters.q}}/>);
        expect(screen.queryByLabelText(/Your compatible/)).not.toBeInTheDocument();
    });
    it('clears compatibility confirmation when an exact scope changes',async()=>{
        const {rerender}=render(await Page({searchParams:Promise.resolve(filters)}));
        fireEvent.change(screen.getByLabelText(/Your compatible/),{target:{value:'1'}});
        fireEvent.click(screen.getByRole('checkbox',{name:/I confirm my rank/}));
        expect(screen.getAllByText('At or better than the last observed rank').length).toBeGreaterThan(0);
        const alternative=query(parse({})).rows.find(row=>row.allottedCategory!==scope.category || row.quota!==scope.quota || row.programme!==scope.programme)!;
        expect(alternative).toBeDefined();
        rerender(await Page({searchParams:Promise.resolve({quota:alternative.quota,programme:alternative.programme,category:alternative.allottedCategory})}));
        expect(screen.getByRole('checkbox',{name:/I confirm my rank/})).not.toBeChecked();
        expect(screen.getByLabelText(/Your compatible/)).toHaveValue('');
        expect(screen.queryByText('At or better than the last observed rank')).not.toBeInTheDocument();
    });
});

const broadCases=[
    {name:'UG',Page:UgPage,parse:parseMccUgFilters,query:queryMccUgRows,scope:{quota:'All India',programme:'MBBS',category:'Open'}},
    {name:'PG',Page:PgPage,parse:parseMccPgFilters,query:queryMccPgRows,scope:{quota:'DNB Quota',programme:'(NBEMS) GENERAL MEDICINE',category:'Open'}},
];
describe.each(broadCases)('NEET $name rank shortlist coverage',({Page,parse,query,scope})=>{
    const confirm=()=>fireEvent.click(screen.getByRole('checkbox',{name:/I confirm my rank/}));
    const rank=(value:string)=>fireEvent.change(screen.getByLabelText(/Your compatible/),{target:{value}});
    const summary=()=>screen.getByRole('region',{name:'Historical rank comparison summary'});
    const results=()=>screen.getByRole('list',{name:/Historical MCC NEET/});
    const narrow=()=>screen.getByRole('checkbox',{name:/Show only groups/});
    it('reports the actual paged subset and never offers complete shortlist filtering on a partial page',async()=>{
        const first=query(parse(scope));
        expect(first.total).toBeGreaterThan(first.rows.length);
        const {rerender}=render(await Page({searchParams:Promise.resolve(scope)}));
        rank(String(first.rows[0].lastRank));
        expect(screen.queryByRole('region',{name:'Historical rank comparison summary'})).not.toBeInTheDocument();
        confirm();
        expect(within(summary()).getByText('This page only')).toBeInTheDocument();
        expect(summary()).toHaveTextContent(`24 of ${first.total} matching source groups`);
        expect(summary()).toHaveTextContent('Remaining pages not compared');
        expect(screen.queryByRole('checkbox',{name:/Show only groups/})).not.toBeInTheDocument();
        expect(within(results()).getAllByRole('listitem')).toHaveLength(24);
        expect(within(summary()).getByText(/remaining pages or narrow/)).toBeInTheDocument();
        const second=query(parse({...scope,page:'2'}));
        rerender(await Page({searchParams:Promise.resolve({...scope,page:'2'})}));
        expect(summary()).toHaveTextContent(`Page 2 of ${second.pageCount}`);
        expect(screen.getByLabelText(/Your compatible/)).toHaveValue(String(first.rows[0].lastRank));
        const matched=second.rows.filter(row=>first.rows[0].lastRank<=row.lastRank).length;
        expect(summary()).toHaveTextContent(`${matched} groups at or better, ${second.rows.length-matched} beyond, 0 not comparable.`);
        expect(screen.getByRole('checkbox',{name:/I confirm my rank/})).toBeChecked();
    });
    it('filters only a complete loaded institution query, restores all rows and does not expose the rank in links',async()=>{
        const first=query(parse(scope)).rows[0];
        const filters={...scope,q:first.institution.slice(0,72)};
        const complete=query(parse(filters));
        expect(complete.total).toBeGreaterThan(0);
        expect(complete.pageCount).toBe(1);
        const {rerender}=render(await Page({searchParams:Promise.resolve(filters)}));
        rank('9999999');confirm();
        expect(summary()).toHaveTextContent('Complete filtered selection');
        expect(summary()).toHaveTextContent(`Applied institution search: ${filters.q.trim()}`);
        expect(summary()).toHaveTextContent(`0 groups at or better, ${complete.total} beyond, 0 not comparable.`);
        fireEvent.click(narrow());
        expect(within(results()).queryByRole('listitem')).not.toBeInTheDocument();
        expect(screen.getByText(/No groups in this filtered historical selection/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button',{name:'Show all historical groups'}));
        expect(within(results()).getAllByRole('listitem')).toHaveLength(complete.total);
        rank('1');fireEvent.click(narrow());
        expect(within(results()).getAllByRole('listitem')).toHaveLength(complete.total);
        expect(Array.from(document.links).every(link=>!link.href.includes('rank=1')&&!link.href.includes('9999999'))).toBe(true);
        rerender(await Page({searchParams:Promise.resolve(scope)}));
        expect(screen.queryByRole('checkbox',{name:/Show only groups/})).not.toBeInTheDocument();
        expect(within(results()).getAllByRole('listitem')).toHaveLength(24);
    });
});
