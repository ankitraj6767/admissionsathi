import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({build:vi.fn(),share:vi.fn(),suggestions:vi.fn(),actor:vi.fn(),sharePanel:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({getCurrentActor:mocks.actor}));
vi.mock('@/components/colleges/owner-expiring-share',()=>({OwnerExpiringShare:(props:unknown)=>{mocks.sharePanel(props);return <p>Expiring share options</p>;}}));
vi.mock('@/services/comparison.service',()=>({buildComparison:mocks.build,getComparisonByShareId:mocks.share}));
vi.mock('@/db/repositories/college.repository',()=>({listFeaturedColleges:mocks.suggestions}));
vi.mock('@/db/repositories/base.repository',()=>({toPlain:(value:unknown)=>value}));
vi.mock('@/components/colleges/comparison-toolbar',()=>({ComparisonToolbar:()=> <p>Choose colleges</p>}));
vi.mock('@/components/colleges/comparison-matrix',()=>({ComparisonMatrix:()=> <p>Matrix</p>}));
vi.mock('@/components/colleges/comparison-spreadsheet-download',()=>({ComparisonSpreadsheetDownload:()=> <p>CSV</p>}));
import CompareCollegesPage from '@/app/(public)/compare-colleges/page';
afterEach(()=>vi.resetAllMocks());
it('distinguishes failed catalogue lookup from confirmed unavailable colleges without clearing selections into suggestions',async()=>{
    mocks.build.mockResolvedValue({colleges:[],rows:[],availability:'unavailable',catalogueAvailable:false});
    const html=renderToStaticMarkup(await CompareCollegesPage({searchParams:Promise.resolve({colleges:'first,second'})}));
    expect(html).toContain('Comparison catalogue temporarily unavailable');
    expect(html).not.toContain('no longer available for comparison');
    expect(mocks.suggestions).not.toHaveBeenCalled();
});
it('renders actual partial profile evidence, warns about failed metric reads and never exposes bearer tokens',async()=>{
    mocks.share.mockResolvedValue({collegeSlugs:['first']});
    mocks.build.mockResolvedValue({colleges:[{id:'first',slug:'first',name:'First',sourceStatus:'unverified'}],rows:[],availability:'partial',catalogueAvailable:true});
    const html=renderToStaticMarkup(await CompareCollegesPage({searchParams:Promise.resolve({share:'PRIVATE_BEARER_VALUE'})}));
    expect(html).toContain('Some evidence reads are temporarily unavailable');
    expect(html).toContain('/api/compare/pdf?slugs=first');
    expect(html).not.toContain('PRIVATE_BEARER_VALUE');
});

it('passes only current loaded public selection and account availability, never incoming share token',async()=>{
    mocks.share.mockResolvedValue({collegeSlugs:['first','second','gone']});
    mocks.build.mockResolvedValue({colleges:[
        {id:'privateA',slug:'first',name:'First',sourceStatus:'unverified'},
        {id:'privateB',slug:'second',name:'Second',sourceStatus:'unverified'},
    ],rows:[],availability:'available',catalogueAvailable:true});
    mocks.actor.mockResolvedValue({id:'private-owner',email:'student@example.com'});
    const html=renderToStaticMarkup(await CompareCollegesPage({searchParams:Promise.resolve({share:'PRIVATE_SHARE_INPUT'})}));
    expect(html).toContain('Expiring share options');
    expect(mocks.sharePanel).toHaveBeenCalledExactlyOnceWith({slugs:['first','second'],names:{first:'First',second:'Second'},accountStatus:'signed-in'});
    expect(html).not.toContain('PRIVATE_SHARE_INPUT');
    expect(html).not.toContain('private-owner');
    mocks.actor.mockRejectedValue(new Error('private account outage'));
    renderToStaticMarkup(await CompareCollegesPage({searchParams:Promise.resolve({colleges:'first,second'})}));
    expect(mocks.sharePanel).toHaveBeenLastCalledWith(expect.objectContaining({accountStatus:'unavailable'}));
});
