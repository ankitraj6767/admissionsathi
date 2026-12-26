// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {beforeEach,describe,expect,it,vi} from 'vitest';
import ArticlesPage,{generateMetadata} from '@/app/(public)/filtered/articles/page';
import NewsPage from '@/app/(public)/news/(index)/page';
import {markReadFailure} from '@/lib/db-read-context';
const mocks=vi.hoisted(()=>({articles:vi.fn(),news:vi.fn(),categories:vi.fn()}));
vi.mock('@/services/editorial.service',()=>({searchArticles:mocks.articles,searchNews:mocks.news,getArticleCategoryOptions:mocks.categories}));
vi.mock('@/components/search/search-box',()=>({SearchBox:({initialQuery}:{initialQuery:string})=><input aria-label="Search articles" defaultValue={initialQuery}/>}));
const result=(items:unknown[]=[],total=items.length,page=1)=>({items,total,page,pageSize:12,totalPages:Math.max(1,Math.ceil(total/12))});
const article=(params:Record<string,string|string[]|undefined>)=>ArticlesPage({searchParams:Promise.resolve(params)});
const news=(params:Record<string,string|string[]|undefined>)=>NewsPage({searchParams:Promise.resolve(params)});
describe('exact public editorial query and recovery',()=>{
    beforeEach(()=>{vi.clearAllMocks();mocks.articles.mockResolvedValue(result());mocks.news.mockResolvedValue(result());mocks.categories.mockResolvedValue(['Custom published topic','Exam Preparation']);});
    it('accepts recorded custom article topics, tag and stored-view order with canonical 44px controls',async()=>{
        mocks.articles.mockResolvedValue(result([{_id:'one',slug:'guide',title:'Guide',category:'Custom published topic',tags:['career planning','engineering'],readingTimeMinutes:undefined,authorName:undefined}]));
        const {container}=render(await article({category:'Custom published topic',tag:'career planning',q:'course',sort:'popular',token:'private'}));
        expect(mocks.articles).toHaveBeenCalledExactlyOnceWith({q:'course',category:'Custom published topic',tag:'career planning',page:1,pageSize:12,sort:'popular'});
        expect(within(screen.getByRole('navigation',{name:'Article topics'})).getByRole('link',{name:'Custom published topic'})).toHaveAttribute('aria-current','page');
        expect(within(screen.getByRole('navigation',{name:'Article sort'})).getByRole('link',{name:'Most recorded views'})).toHaveAttribute('aria-current','page');
        const other=screen.getByRole('link',{name:'Filter articles by tag engineering'});
        expect(other.className).toContain('min-h-11');
        expect(Object.fromEntries(new URL(other.getAttribute('href')!,'https://site.invalid').searchParams)).toEqual({q:'course',category:'Custom published topic',tag:'engineering',sort:'popular'});
        expect(container.innerHTML).not.toContain('token=private');
        expect(screen.getByText(/Author not recorded.*Publication date not recorded/)).toBeTruthy();
    });
    it('blocks invalid/repeated article queries, preserves only valid filters for explicit recovery and does not echo arbitrary metadata',async()=>{
        render(await article({category:['Exam Preparation','Other'],tag:'engineering',sort:'invalid',q:'physics'}));
        expect(mocks.articles).not.toHaveBeenCalled();
        expect(screen.getByRole('heading',{name:'Some article filters need checking'})).toBeTruthy();
        expect(screen.getByRole('link',{name:'Keep valid selections'})).toHaveAttribute('href','/articles?q=physics&tag=engineering');
        expect(screen.queryByRole('textbox',{name:'Search articles'})).toBeNull();
        const metadata=await generateMetadata({searchParams:Promise.resolve({category:'private@email.invalid'})});
        expect(JSON.stringify(metadata)).not.toContain('private@email.invalid');
        expect(metadata.robots).toMatchObject({index:false});
    });
    it('distinguishes article catalogue outage from empty and preserves first-page recovery without duplicate pagination',async()=>{
        mocks.articles.mockImplementationOnce(async()=>{markReadFailure();return result();});
        const first=render(await article({q:'physics',category:'Exam Preparation',page:'4'}));
        expect(screen.getByRole('heading',{name:'Article directory temporarily unavailable'})).toBeTruthy();
        expect(screen.getByRole('link',{name:'Retry this search'})).toHaveAttribute('href','/articles?q=physics&category=Exam+Preparation&page=4');
        expect(screen.queryByText(/0 published articles/)).toBeNull();
        first.unmount();
        mocks.articles.mockResolvedValueOnce(result([],15,4));
        render(await article({q:'physics',category:'Exam Preparation',page:'4'}));
        expect(screen.getAllByRole('link',{name:'First page'})).toHaveLength(1);
        expect(screen.getByRole('link',{name:'First page'})).toHaveAttribute('href','/articles?q=physics&category=Exam+Preparation');
    });
    it('blocks unrecognized/repeated news category without a broader result and retains actual valid category in a healthy query',async()=>{
        const bad=render(await news({category:['registration','result'],q:'notice'}));
        expect(mocks.news).not.toHaveBeenCalled();
        expect(screen.getByRole('heading',{name:'Some news filters need checking'})).toBeTruthy();
        bad.unmount();
        render(await news({category:'registration',q:'notice',token:'private'}));
        expect(mocks.news).toHaveBeenCalledExactlyOnceWith({q:'notice',category:'registration',page:1,pageSize:15});
        expect(within(screen.getByRole('navigation',{name:'News topics'})).getByRole('link',{name:'Registration'}).getAttribute('href')).not.toContain('token=');
    });
    it('distinguishes unavailable news from healthy zero without implying no official announcement',async()=>{
        mocks.news.mockImplementationOnce(async()=>{markReadFailure();return result();});
        const first=render(await news({q:'notice',category:'registration'}));
        expect(screen.getByRole('heading',{name:'News directory temporarily unavailable'})).toBeTruthy();
        expect(screen.getByRole('link',{name:'Retry this search'})).toHaveAttribute('href','/news?q=notice&category=registration');
        first.unmount();
        render(await news({q:'notice',category:'registration'}));
        expect(screen.getByRole('heading',{name:'No updates match these selections'})).toBeTruthy();
        expect(screen.getByRole('link',{name:'Official institution notices'})).toHaveAttribute('href','/institution-admission-notices');
    });
});
