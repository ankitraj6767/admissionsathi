// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,expect,it,vi} from 'vitest';
import Page from '@/app/(public)/neet-ug-mcc-round2-historical-ranks/page';
import {queryMccUgR2Rows,parseMccUgR2Filters,MCC_UG_R2_SOURCE} from '@/lib/mcc-neetug-round2-ranks';
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:{href:string;children:React.ReactNode})=><a href={href}>{children}</a>}));
vi.mock('@/lib/seo/metadata',()=>({buildMetadata:()=>({})}));
afterEach(cleanup);
const page=(params:Record<string,string|string[]|undefined>)=>Page({searchParams:Promise.resolve(params)});
const list=()=>screen.getByRole('list',{name:'MCC UG Round 2 historical observed groups'});
const summary=()=>screen.getByRole('region',{name:'Round 2 historical rank summary'});
const rank=()=>screen.getByLabelText('Compatible NEET UG overall rank (optional)');
const confirm=()=>screen.getByRole('checkbox',{name:/I confirm my rank/});

it('renders source-specific exclusions, separates fresh and upgraded and links official page endpoints',async()=>{
    const first=queryMccUgR2Rows(parseMccUgR2Filters({})).rows[0];
    render(await page({}));
    expect(screen.getByRole('heading',{level:1})).toHaveTextContent('final Round 2');
    expect(screen.getByText(/7,675 explicitly retained allotments/)).toBeInTheDocument();
    expect(screen.getByText(/161 NRI-priority annotated/)).toBeInTheDocument();
    expect(screen.getByText(/9 “Allotted” remarks with no explicit current Round 2/)).toBeInTheDocument();
    const cards=within(list()).getAllByRole('listitem');
    expect(cards).toHaveLength(24);
    expect(cards[0].querySelector('h3')).toHaveTextContent(first.institution);
    expect(cards[0]).toHaveTextContent('Fresh allotments');
    expect(cards[0]).toHaveTextContent('Upgraded allotments');
    expect(cards[0].querySelector('a')).toHaveAttribute('href',MCC_UG_R2_SOURCE+'#page='+first.firstPage);
    expect(screen.queryByLabelText('Compatible NEET UG overall rank (optional)')).not.toBeInTheDocument();
});

it('requires exact scope and confirmation, rejects full invalid strings and filters only complete observed groups',async()=>{
    const first=queryMccUgR2Rows(parseMccUgR2Filters({})).rows[0];
    const scope={quota:first.quota,programme:first.programme,category:first.allottedCategory,q:first.institution.slice(0,70)};
    const result=queryMccUgR2Rows(parseMccUgR2Filters(scope));
    expect(result.pageCount).toBe(1);
    render(await page(scope));
    fireEvent.change(rank(),{target:{value:'9999999'}});
    expect(screen.queryByRole('region',{name:'Round 2 historical rank summary'})).not.toBeInTheDocument();
    fireEvent.click(confirm());
    expect(summary()).toHaveTextContent('Complete filtered source selection');
    expect(within(list()).getAllByText('Beyond last observed rank')).toHaveLength(result.total);
    const only=screen.getByRole('checkbox',{name:/Show only groups/});
    fireEvent.click(only);
    expect(within(list()).queryByRole('listitem')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Show all historical groups'}));
    expect(within(list()).getAllByRole('listitem')).toHaveLength(result.total);
    fireEvent.change(rank(),{target:{value:'10000000'}});
    expect(rank()).toHaveValue('10000000');
    expect(rank()).toHaveAttribute('aria-invalid','true');
    expect(screen.queryByRole('region',{name:'Round 2 historical rank summary'})).not.toBeInTheDocument();
    expect(Array.from(document.links).every(link=>!link.href.includes('9999999')&&!link.href.includes('10000000'))).toBe(true);
});

it('preserves exact filtered page count without offering a complete filter on a partial page',async()=>{
    const scope={quota:'All India',programme:'MBBS',category:'Open'};
    const result=queryMccUgR2Rows(parseMccUgR2Filters(scope));
    expect(result.total).toBeGreaterThan(24);
    const {rerender}=render(await page(scope));
    fireEvent.change(rank(),{target:{value:'1'}});
    fireEvent.click(confirm());
    expect(summary()).toHaveTextContent('This page only');
    expect(summary()).toHaveTextContent('remaining pages not compared');
    expect(screen.queryByRole('checkbox',{name:/Show only groups/})).not.toBeInTheDocument();
    rerender(await page({...scope,page:'2'}));
    expect(summary()).toHaveTextContent('page 2 of '+result.pageCount);
    expect(rank()).toHaveValue('1');
    expect(confirm()).toBeChecked();
    rerender(await page({...scope,quota:[scope.quota,scope.quota]}));
    expect(screen.getByRole('alert')).toHaveTextContent('unrecognised or repeated');
    expect(screen.queryByLabelText('Compatible NEET UG overall rank (optional)')).not.toBeInTheDocument();
});

it('restarts rank confirmation when the exact institution search changes and never puts rank in the filter form',async()=>{
    const scope={quota:'All India',programme:'MBBS',category:'Open'};
    const {rerender}=render(await page(scope));
    fireEvent.change(rank(),{target:{value:'123456'}});
    fireEvent.click(confirm());
    expect(rank()).toHaveValue('123456');
    expect(rank()).not.toHaveAttribute('name');
    expect(rank().closest('form')).toBeNull();
    expect(Array.from(document.links).every(link=>!link.href.includes('123456'))).toBe(true);
    const first=queryMccUgR2Rows(parseMccUgR2Filters(scope)).rows[0];
    rerender(await page({...scope,q:first.institution.slice(0,40)}));
    expect(rank()).toHaveValue('');
    expect(confirm()).not.toBeChecked();
    expect(screen.queryByRole('region',{name:'Round 2 historical rank summary'})).not.toBeInTheDocument();
});

it('shows the full applied long quota separate from the native select draft without changing filter form keys',async()=>{
    const quota='Employees State Insurance Scheme Nursing Quota (ESI- IP Quota Nursing)';
    const {rerender}=render(await page({quota}));
    const select=screen.getByRole('combobox',{name:'Allotted quota',exact:true});
    expect(select).toHaveValue(quota);
    const applied=document.getElementById('mcc-ug-r2-applied-quota')!;
    expect(applied).toHaveTextContent('Applied quota: '+quota);
    expect(applied).toHaveClass('[overflow-wrap:anywhere]');
    expect(applied).toBeVisible();
    expect(select).toHaveAccessibleDescription('Applied quota: '+quota);
    fireEvent.change(select,{target:{value:'Employees State Insurance Scheme(ESI)'}});
    expect(applied).toHaveTextContent('Applied quota: '+quota);
    expect(Array.from(new FormData(select.closest('form')!).keys()).sort()).toEqual(['category','programme','q','quota']);
    rerender(await page({quota:[quota,quota]}));
    expect(document.getElementById('mcc-ug-r2-applied-quota')).toBeNull();
    expect(screen.getByRole('combobox',{name:'Allotted quota',exact:true})).not.toHaveAttribute('aria-describedby');
    rerender(await page({}));
    expect(document.getElementById('mcc-ug-r2-applied-quota')).toBeNull();
});
