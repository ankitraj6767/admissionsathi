// @vitest-environment jsdom
import {render,screen,within} from '@testing-library/react';
import {describe,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({read:vi.fn(),related:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/content.repository',()=>({getArticleBySlug:mocks.read,listRelatedArticles:mocks.related}));
vi.mock('@/lib/cache',()=>({cached:(fn:unknown)=>fn,CACHE_TAGS:{articles:'articles'},CACHE_TTL:{medium:100}}));
vi.mock('@/components/analytics/view-count-tracker',()=>({ViewCountTracker:()=>null}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title}:{title:string})=><h1>{title}</h1>}));
import ArticleDetailPage from '@/app/(public)/articles/[slug]/page';
const article={_id:'0001',title:'Guide',slug:'guide',category:'Admission',contentHtml:'<h2 id="first">First section</h2><p>Article text</p><h3>Second section</h3><h2 id="first">Third section</h2>',tableOfContents:[{id:'first',label:'Start here',level:2},{id:'missing',label:'Old heading',level:2}],faqs:[{question:'Question',answer:'<h2 id="first">FAQ answer</h2>'}],tags:[],publishedAt:'2026-12-01'};
describe('article reading journey',()=>{
    it('shows one accessible pre-body TOC, actual focusable targets and no stale heading links',async()=>{
        mocks.read.mockResolvedValue({...article,authorName:'Editorial team',readingTimeMinutes:5,viewCount:0});
        const {container}=render(await ArticleDetailPage({params:Promise.resolve({slug:'guide'})}));
        const nav=screen.getByRole('navigation',{name:'On this page'});
        expect(screen.getAllByRole('navigation',{name:'On this page'})).toHaveLength(1);
        expect(nav.compareDocumentPosition(screen.getByText('Article text'))&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(within(nav).queryByText('Old heading')).toBeNull();
        for(const link of within(nav).getAllByRole('link')){
            const id=link.getAttribute('href')!.slice(1);
            expect(container.querySelectorAll('[id="'+id+'"]')).toHaveLength(1);
            expect(document.getElementById(id)?.getAttribute('tabindex')).toBe('-1');
            expect(link.className).toContain('min-h-11');
        }
        expect(screen.getByText('0 recorded views')).toBeTruthy();
        expect(screen.getByText('5 min read')).toBeTruthy();
        expect(screen.getByText('Editorial team')).toBeTruthy();
        const heading=document.getElementById('first')!;
        heading.focus();
        expect(document.activeElement).toBe(heading);
        const allIds=Array.from(container.querySelectorAll('[id]')).map(el=>el.id);
        expect(new Set(allIds).size).toBe(allIds.length);
    });
    it('shows missing metadata and missing article material honestly without fabricated counts',async()=>{
        mocks.read.mockResolvedValue({...article,contentHtml:'<p><br></p>',tableOfContents:[],faqs:[],publishedAt:undefined,authorName:undefined,readingTimeMinutes:undefined,viewCount:undefined});
        render(await ArticleDetailPage({params:Promise.resolve({slug:'guide'})}));
        expect(screen.getByText('Author not recorded')).toBeTruthy();
        expect(screen.getByText('Publication date not recorded')).toBeTruthy();
        expect(screen.getByText('Reading time not recorded')).toBeTruthy();
        expect(screen.getByText('Views not recorded')).toBeTruthy();
        expect(screen.getByText(/Full article text is not recorded/)).toBeTruthy();
        expect(screen.queryByRole('navigation',{name:'On this page'})).toBeNull();
    });
});
