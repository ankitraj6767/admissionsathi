import { AsyncLocalStorage } from 'node:async_hooks';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import nextConfig from '../../../next.config';

beforeAll(() => { vi.stubGlobal('AsyncLocalStorage', AsyncLocalStorage); });
afterAll(() => vi.unstubAllGlobals());

async function route(path: string, headers = {}, cookies = {}) {
    const { unstable_getResponseFromNextConfig } = await import('next/experimental/testing/server');
    return unstable_getResponseFromNextConfig({
        url: 'https://admissionsathi.org' + path, nextConfig, headers, cookies,
    });
}

const cdn = 'Vercel-CDN-Cache-Control';
it('sets route-specific CDN lifetimes and publication tags for public documents', async () => {
    for (const [path, seconds, tag] of [
        ['/', 3600, 'homepage'],
        ['/colleges', 21600, 'colleges'],
        ['/colleges?course=llb', 21600, 'colleges'],
        ['/colleges/course/llb', 43200, 'courses'],
        ['/colleges/city/mumbai', 43200, 'geo'],
        ['/courses/bca', 43200, 'courses'],
        ['/courses/b-tech/fees', 43200, 'courses'],
        ['/exams/ailet/dates', 10800, 'exams'],
        ['/colleges/example/fees', 43200, 'colleges'],
        ['/colleges/example/reviews', 3600, 'reviews'],
        ['/articles', 7200, 'articles'],
        ['/news', 900, 'news'],
        ['/book-counselling', 3600, 'counsellors'],
    ] as const) {
        const response = await route(path);
        expect(response.headers.get(cdn), path).toBe('public, max-age=' + seconds);
        expect(response.headers.get('Vercel-Cache-Tag')?.split(',')).toContain('as-public-' + tag);
        expect(response.headers.get('cache-control')).toBeNull();
    }
});

it('bypasses personal, live, search and framework requests', async () => {
    for (const path of ['/admin', '/dashboard', '/account', '/login', '/api/auth/session', '/api/analytics/collect',
        '/search', '/colleges?q=delhi', '/exams?page=2', '/courses?sort=name', '/book-counselling?counsellor=a',
        '/articles?_rsc=abc']) {
        expect((await route(path)).headers.has(cdn), path).toBe(false);
    }
    for (const name of ['authorization', 'next-action', 'rsc', 'next-router-prefetch', 'next-router-state-tree']) {
        expect((await route('/', { [name]: '1' })).headers.has(cdn), name).toBe(false);
    }
});

it('keeps sessions private and routes only guests to the static null response', async () => {
    const guest = await route('/api/auth/session', {}, { theme: 'dark' });
    expect(guest.headers.get('x-middleware-rewrite')).toContain('/guest-session.json');
    expect(guest.headers.get('cache-control')).toContain('no-store');
    for (const key of ['authjs.session-token', '__Secure-authjs.session-token.0']) {
        const cookies = { theme: 'dark', [key]: 'fixture' };
        expect((await route('/', {}, cookies)).headers.has(cdn)).toBe(false);
        const session = await route('/api/auth/session', {}, cookies);
        expect(session.headers.has('x-middleware-rewrite')).toBe(false);
        expect(session.headers.get('cache-control')).toContain('no-store');
    }
});

it('keeps route conditions within the Vercel deployment limit', async () => {
    for (const rule of await nextConfig.headers!()) {
        expect((rule.missing?.length ?? 0) + (rule.has?.length ?? 0), rule.source).toBeLessThanOrEqual(16);
    }
});

it('routes only live filters and named availability away from static files', async () => {
    for (const path of ['/colleges', '/colleges?utm_source=test', '/colleges/course/llb',
        '/book-counselling?college=example&type=college', '/articles', '/courses', '/exams']) {
        expect((await route(path)).headers.has('x-middleware-rewrite'), path).toBe(false);
    }
    for (const path of ['/colleges?q=delhi', '/colleges?placement=1', '/colleges/course/llb?page=2',
        '/colleges/state/bihar?sort=ranking', '/courses?level=ug', '/exams?year=2027',
        '/resources?type=guide', '/scholarships/course/b-tech?level=Diploma', '/previous-year-papers?year=2026',
        '/courses/level/undergraduate?sort=fee-low', '/exams/category/engineering?page=2', '/articles?tag=test', '/book-counselling?counsellor=example']) {
        const target = (await route(path)).headers.get('x-middleware-rewrite');
        expect(target, path).toContain('/filtered' + path.split('?')[0]);
    }
});

it('does not cache access-controlled resource material or expose protected route referrers',async()=>{
    for(const path of ['/resources/sample','/guides/sample','/mock-tests/sample','/ebooks/sample','/webinars/sample','/previous-year-papers/sample']){
        const result=await route(path);
        expect(result.headers.get('cache-control'),path).toContain('no-store');
        expect(result.headers.get('referrer-policy'),path).toBe('no-referrer');
        expect(result.headers.has(cdn),path).toBe(false);
    }
    const protectedResult=await route('/resource-access/sample',{}, {'authjs.session-token':'fixture'});
    expect(protectedResult.headers.get('cache-control')).toBe('private, no-store');
    expect(protectedResult.headers.get(cdn)).toBe('private, no-store');
    expect(protectedResult.headers.get('referrer-policy')).toBe('no-referrer');
    expect(protectedResult.headers.get('x-robots-tag')).toBe('noindex, nofollow');
});
