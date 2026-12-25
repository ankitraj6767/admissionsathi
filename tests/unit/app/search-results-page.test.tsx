import { PassThrough } from 'node:stream';
import type { ReactNode } from 'react';
import { renderToPipeableStream } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SearchResponse } from '@/services/search.service';

const mocks = vi.hoisted(() => ({search:vi.fn(), log:vi.fn()}));
vi.mock('@/services/search.service', () => ({
    globalSearch:mocks.search, logSearchQuery:mocks.log,
    getSearchExamples:()=>['IIT Delhi','B.Tech','NEET UG'],
}));
vi.mock('@/components/shared/page-header', () => ({PageHeader:({title,children}:{title:string;children:ReactNode})=><header><h1>{title}</h1>{children}</header>}));
vi.mock('@/components/search/search-box', () => ({SearchBox:({initialQuery,types,directoryParams}:{initialQuery:string;types?:string[];directoryParams:Record<string,string>})=><input aria-label="Search box" readOnly value={initialQuery} data-types={types?.join(',')} data-scope={directoryParams.type}/>}));
vi.mock('@/lib/seo/json-ld', () => ({JsonLd:()=>null,buildBreadcrumbJsonLd:()=>({})}));
vi.mock('@/components/ui/intent-link', () => ({
    IntentLink:({href,children,...props}: React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>,
}));
import SearchPage, { generateMetadata } from '@/app/(public)/search/page';

const healthy: SearchResponse = {term:'private-query',groups:[],total:0,tookMs:1};
function gate<T>() {
    let resolve!: (value:T)=>void;
    const promise=new Promise<T>((done)=>{resolve=done;});
    return {promise,resolve};
}
function stream(page: ReactNode) {
    let html='';
    const output=new PassThrough();
    output.on('data',(data)=>{html+=data.toString();});
    const done=new Promise<string>((resolve,reject)=>{
        output.on('end',()=>resolve(html));
        output.on('error',reject);
    });
    const renderer=renderToPipeableStream(<html><body>{page}</body></html>,{
        bootstrapScripts:['/test.js'],
        onShellReady(){renderer.pipe(output);},
        onShellError(error){output.destroy(error as Error);},
        onError(error){output.destroy(error as Error);},
    });
    return {html:()=>html,done};
}
beforeEach(()=>{vi.resetAllMocks();mocks.search.mockResolvedValue(healthy);});

describe('search page delivery', () => {
    it('streams search/filter controls before scoped catalogue lookup resolves and does not log scoped zeros', async () => {
        const pending=gate<SearchResponse>();
        mocks.search.mockReturnValue(pending.promise);
        const page=await SearchPage({searchParams:Promise.resolve({q:'private-query',type:'college'})});
        const rendered=stream(page);
        try {
            await vi.waitFor(()=>expect(rendered.html()).toContain('Loading search results'),{timeout:5000});
            expect(rendered.html()).toContain('Search box');
            expect(rendered.html()).toContain('Filter search by content type');
            expect(rendered.html()).toContain('data-types="college"');
            expect(rendered.html()).not.toContain('No matches found');
            expect(mocks.search).toHaveBeenCalledExactlyOnceWith('private-query',{limitPerGroup:8,types:['college']});
        } finally {pending.resolve(healthy);}
        expect(await rendered.done).toContain('No matches found');
        expect(mocks.log).not.toHaveBeenCalled();
    });
    it('ignores arbitrary scope values and logs only privacy-sanitized topic for successful full search', async () => {
        const page=await SearchPage({searchParams:Promise.resolve({q:'student@example.invalid',type:'private-id'})});
        await stream(page).done;
        expect(mocks.search).toHaveBeenCalledExactlyOnceWith('student@example.invalid',{limitPerGroup:8});
        expect(mocks.log).toHaveBeenCalledExactlyOnceWith({term:'Other search',resultCount:0,scope:'search_page'});
        const metadata=await generateMetadata();
        expect(JSON.stringify(metadata)).not.toContain('student@example.invalid');
    });
    it('does not dispatch invalid short input or log an outage', async () => {
        await stream(await SearchPage({searchParams:Promise.resolve({q:'A'})})).done;
        expect(mocks.search).not.toHaveBeenCalled();
        mocks.search.mockResolvedValue({...healthy,unavailable:true});
        expect(await stream(await SearchPage({searchParams:Promise.resolve({q:'IIT Delhi'})})).done).toContain('Search temporarily unavailable');
        expect(mocks.log).not.toHaveBeenCalled();
    });
});
