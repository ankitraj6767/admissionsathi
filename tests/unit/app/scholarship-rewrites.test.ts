import { AsyncLocalStorage } from 'node:async_hooks';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import nextConfig from '../../../next.config';
beforeAll(()=>vi.stubGlobal('AsyncLocalStorage',AsyncLocalStorage));
afterAll(()=>vi.unstubAllGlobals());
async function destination(path:string) {
    const {unstable_getResponseFromNextConfig}=await import('next/experimental/testing/server');
    const response=await unstable_getResponseFromNextConfig({url:'https://admissionsathi.org'+path,nextConfig});
    return response.headers.get('x-middleware-rewrite');
}
it('routes each new scholarship filter to live global and course-scoped pages, preserving query',async()=>{
    for(const key of ['state=delhi','deadline=past','deadlineFrom=2026-12-01','deadlineTo=2026-12-31']){
        expect(await destination('/scholarships?'+key)).toContain('/filtered/scholarships?'+key);
        expect(await destination('/scholarships/course/b-tech?'+key)).toContain('/filtered/scholarships/course/b-tech?'+key);
    }
    expect(await destination('/scholarships')).toBeNull();
    expect(await destination('/scholarships/course/b-tech')).toBeNull();
});
