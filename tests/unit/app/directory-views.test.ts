import { AsyncLocalStorage } from 'node:async_hooks';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { viewRules } from '@/config/directory-views';

beforeAll(() => { vi.stubGlobal('AsyncLocalStorage', AsyncLocalStorage); });
afterAll(() => vi.unstubAllGlobals());

const rules = viewRules([
    { area: 'courses', query: { q: 'B.Tech (IT)' } },
    { area: 'articles', query: { category: 'Fees & Finance' } },
    { area: 'colleges', query: { city: 'delhi', category: 'law' },
        emptyValues: { key: 'category', values: ['law', 'medical'] } },
]);

async function target(path: string) {
    const { unstable_getResponseFromNextConfig } = await import('next/experimental/testing/server');
    const response = await unstable_getResponseFromNextConfig({
        url: 'https://admissionsathi.org' + path,
        nextConfig: { rewrites: async () => ({ beforeFiles: rules, afterFiles: [], fallback: [] }) },
    });
    return response.headers.get('x-middleware-rewrite');
}

it('matches literal published course names and categories only', async () => {
    expect(await target('/courses?q=B.Tech%20(IT)')).toContain('/directory-view/0');
    expect(await target('/courses?q=BxTech%20(IT)')).toBeNull();
    expect(await target('/courses?q=B.Tech%20(IT)&sort=fee-low')).toBeNull();
    expect(await target('/articles?category=Fees%20%26%20Finance')).toContain('/directory-view/1');
    expect(await target('/articles?category=Fees%20%26%20Finance&page=2')).toBeNull();
});

it('shares only known empty combinations and retains other selections', async () => {
    expect(await target('/colleges?category=medical&city=delhi')).toContain('/directory-view/2');
    expect(await target('/colleges?city=delhi&category=law')).toContain('/directory-view/2');
    expect(await target('/colleges?city=delhi&category=engineering')).toBeNull();
    expect(await target('/colleges?city=delhi&category=law&state=delhi')).toBeNull();
    for (const rule of rules) expect(rule.has.length + rule.missing.length).toBeLessThanOrEqual(16);
});
