// @vitest-environment jsdom
import { fireEvent, render, screen, cleanup } from '@testing-library/react';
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
        const confirm=screen.getByRole('checkbox');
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
        rerender(<Rows scope={{...scope,category:'mismatch'}} rows={query(parse(filters)).rows} sourceUrl="https://mcc.nic.in/"/>);
        expect(screen.queryByLabelText(/Your compatible/)).not.toBeInTheDocument();
    });
    it('clears compatibility confirmation when an exact scope changes',async()=>{
        const {rerender}=render(await Page({searchParams:Promise.resolve(filters)}));
        fireEvent.change(screen.getByLabelText(/Your compatible/),{target:{value:'1'}});
        fireEvent.click(screen.getByRole('checkbox'));
        expect(screen.getAllByText('At or better than the last observed rank').length).toBeGreaterThan(0);
        const alternative=query(parse({})).rows.find(row=>row.allottedCategory!==scope.category || row.quota!==scope.quota || row.programme!==scope.programme)!;
        expect(alternative).toBeDefined();
        rerender(await Page({searchParams:Promise.resolve({quota:alternative.quota,programme:alternative.programme,category:alternative.allottedCategory})}));
        expect(screen.getByRole('checkbox')).not.toBeChecked();
        expect(screen.getByLabelText(/Your compatible/)).toHaveValue('');
        expect(screen.queryByText('At or better than the last observed rank')).not.toBeInTheDocument();
    });
});
