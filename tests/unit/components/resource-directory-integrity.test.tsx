// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {beforeEach,describe,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({list:vi.fn(),options:vi.fn(),exam:vi.fn()}));
vi.mock('@/db/repositories/content.repository',()=>({listResources:mocks.list}));
vi.mock('@/db/repositories/exam.repository',()=>({listPublishedExamOptions:mocks.options,findResourceExamOptionBySlug:mocks.exam}));
vi.mock('@/db/repositories/base.repository',()=>({toPlain:(value:unknown)=>value}));
vi.mock('@/lib/cache',()=>({cached:(fn:unknown)=>fn,CACHE_TAGS:{exams:'exams',resources:'resources'},CACHE_TTL:{long:60,medium:60}}));
import catalogue from '../../../data/verified/official-exam-resource-catalogue.json';
import {officialResourceMetadata} from '@/lib/official-resource-reference';
import {ResourceListing} from '@/components/resources/resource-listing';
import {markReadFailure} from '@/lib/db-read-context';
const result=(items:unknown[]=[],total=items.length,page=1)=>({items,total,page,pageSize:15,totalPages:Math.max(1,Math.ceil(total/15))});
const props={basePath:'/resources',title:'Resources',description:'Public material catalogue'};
const options=[{slug:'jee-main',shortName:'JEE Main'},{slug:'neet-ug',shortName:'NEET UG'}];
describe('exact resource directory discovery',()=>{
    beforeEach(()=>{vi.clearAllMocks();mocks.list.mockResolvedValue(result());mocks.options.mockResolvedValue(options);mocks.exam.mockResolvedValue(null);});
    it('filters by exact linked exam ID, preserves type/year/q through public links and omits arbitrary query baggage',async()=>{
        mocks.exam.mockResolvedValue({id:'000000000000000000000001',slug:'jee-main',shortName:'JEE Main'});
        mocks.list.mockResolvedValue(result([{_id:'one',slug:'free-paper',title:'Free paper',type:'previous_year_paper',isFree:true,requiresLogin:false}],26,2));
        const {container}=render(await ResourceListing({...props,searchParams:{exam:'jee-main',type:'previous_year_paper',q:'chemistry',year:'2027',page:'2',email:'private@example.invalid',share:'token'}}));
        expect(mocks.exam).toHaveBeenCalledExactlyOnceWith('jee-main');
        expect(mocks.list).toHaveBeenCalledExactlyOnceWith({q:'chemistry',type:'previous_year_paper',year:2027,page:2,pageSize:15,examId:'000000000000000000000001'});
        const nav=screen.getByRole('navigation',{name:'Filter by linked exam'});
        expect(within(nav).getByRole('link',{name:'JEE Main'})).toHaveAttribute('aria-current','page');
        const neet=new URL(within(nav).getByRole('link',{name:'NEET UG'}).getAttribute('href')!,'https://site.invalid');
        expect(Object.fromEntries(neet.searchParams)).toEqual({q:'chemistry',exam:'neet-ug',type:'previous_year_paper',year:'2027'});
        const page=within(screen.getByRole('navigation',{name:'Pagination'})).getByRole('link',{name:'Previous page'});
        const pageUrl=new URL(page.getAttribute('href')!,'https://site.invalid');
        expect(Object.fromEntries(pageUrl.searchParams)).toEqual({q:'chemistry',exam:'jee-main',type:'previous_year_paper',year:'2027'});
        expect(container.innerHTML).not.toContain('private@example.invalid');
        expect(container.innerHTML).not.toContain('share=token');
        expect(container.querySelector('input[name="exam"]')).toHaveValue('jee-main');
        expect(screen.getByRole('link',{name:/Remove Linked exam filter: JEE Main/}).getAttribute('href')).not.toContain('exam=');
    });
    it('shows issuer provenance only as a candidate; no source URL or access claim before live detail verification',async()=>{
        const source=catalogue.records[0] as Parameters<typeof officialResourceMetadata>[0];
        mocks.list.mockResolvedValue(result([
            {_id:'one',...source,status:'published',isDeleted:false,isFree:null,requiresLogin:null,officialReference:officialResourceMetadata(source)},
            {_id:'two',slug:'conflicting-reference',title:'Conflicting marker',type:'guide',isFree:true,requiresLogin:true,officialReference:{sourceId:'wrong'},questionCount:10},
            {_id:'three',slug:'null-reference',title:'Null marker',type:'guide',isFree:true,requiresLogin:false,officialReference:null},
        ]));
        const {container}=render(await ResourceListing({...props,searchParams:{}}));
        expect(screen.getAllByText('Issuer reference · verify details')).toHaveLength(3);
        expect(screen.getByText(`Issuer: ${source.issuer}`)).toBeTruthy();
        expect(screen.getByText(new RegExp(source.periodLabel))).toBeTruthy();
        expect(screen.queryByText('Free')).toBeNull();
        expect(screen.queryByText('Login required')).toBeNull();
        expect(screen.queryByText('10 Qs')).toBeNull();
        expect(container.innerHTML).not.toContain(source.externalUrl);
        expect(screen.getByRole('link',{name:`View resource: ${source.title}`})).toHaveAttribute('href',`/guides/${source.slug}`);
    });
    it('fails closed on repeated, invalid or conflicting typed route filters without querying broad results',async()=>{
        render(await ResourceListing({...props,basePath:'/guides',type:'guide',searchParams:{type:'ebook',year:['2026','2027'],q:'application'}}));
        expect(mocks.list).not.toHaveBeenCalled();
        expect(mocks.exam).not.toHaveBeenCalled();
        expect(screen.getByRole('heading',{name:'Some resource filters need checking'})).toBeTruthy();
        expect(screen.getByRole('link',{name:'Keep valid selections'})).toHaveAttribute('href','/guides?q=application');
        expect(screen.queryByText(/0 published resources/)).toBeNull();
    });
    it('keeps unresolved selected exams distinct from healthy empty and drops only that filter for recovery',async()=>{
        render(await ResourceListing({...props,searchParams:{q:'paper',exam:'hidden-exam',type:'previous_year_paper',year:'2026'}}));
        expect(mocks.exam).toHaveBeenCalledExactlyOnceWith('hidden-exam');
        expect(mocks.list).not.toHaveBeenCalled();
        expect(screen.getByRole('heading',{name:'Linked exam not found in the published directory'})).toBeTruthy();
        const target=new URL(screen.getByRole('link',{name:'Remove linked exam filter'}).getAttribute('href')!,'https://site.invalid');
        expect(Object.fromEntries(target.searchParams)).toEqual({q:'paper',type:'previous_year_paper',year:'2026'});
    });
    it('distinguishes catalogue read failure from a real zero and preserves exact retry selections',async()=>{
        mocks.list.mockImplementationOnce(async()=>{markReadFailure();return result();});
        const first=render(await ResourceListing({...props,searchParams:{q:'paper',year:'2026',page:'2'}}));
        expect(screen.getByRole('heading',{name:'Resource directory temporarily unavailable'})).toBeTruthy();
        expect(screen.getByRole('link',{name:'Retry this search'})).toHaveAttribute('href','/resources?q=paper&year=2026&page=2');
        expect(screen.queryByText(/0 published resources/)).toBeNull();
        first.unmount();
        render(await ResourceListing({...props,searchParams:{q:'paper',year:'2026'}}));
        expect(screen.getByRole('heading',{name:'No resources match these selections'})).toBeTruthy();
        expect(screen.getByRole('link',{name:'Official exam resources'})).toHaveAttribute('href','/official-exam-resources');
    });
    it('offers one first-page action without losing linked exam and type selections on out-of-range',async()=>{
        mocks.exam.mockResolvedValue({id:'000000000000000000000001',slug:'jee-main',shortName:'JEE Main'});
        mocks.list.mockResolvedValue(result([],18,4));
        render(await ResourceListing({...props,basePath:'/previous-year-papers',type:'previous_year_paper',searchParams:{q:'physics',exam:'jee-main',year:'2026',page:'4'}}));
        expect(screen.getAllByRole('link',{name:'First page'})).toHaveLength(1);
        expect(screen.getByRole('link',{name:'First page'})).toHaveAttribute('href','/previous-year-papers?q=physics&exam=jee-main&year=2026');
        expect(screen.queryByRole('navigation',{name:'Pagination'})).toBeNull();
    });
    it('retains a selected published exam not in the bounded options and shows option outage separately',async()=>{
        mocks.exam.mockResolvedValue({id:'000000000000000000000002',slug:'gate',shortName:'GATE'});
        mocks.options.mockImplementationOnce(async()=>{markReadFailure();return [];});
        mocks.list.mockResolvedValue(result());
        render(await ResourceListing({...props,searchParams:{exam:'gate'}}));
        expect(screen.getByText(/Exam filter options are temporarily unavailable/)).toBeTruthy();
        expect(within(screen.getByRole('navigation',{name:'Filter by linked exam'})).getByRole('link',{name:'GATE'})).toHaveAttribute('aria-current','page');
        expect(screen.getByRole('heading',{name:'No resources match these selections'})).toBeTruthy();
    });
});
