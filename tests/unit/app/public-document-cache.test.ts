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
it('only permits a short shared TTL for public documents', async () => {
    for (const path of ['/', '/colleges', '/courses/bca', '/exams/ailet/dates', '/colleges/example/fees']) {
        const response = await route(path);
        expect(response.headers.get(cdn), path).toBe('public, max-age=120');
        expect(response.headers.get('cache-control')).toBeNull();
    }
    for (const path of ['/admin', '/dashboard', '/account', '/login', '/api/auth/session', '/api/analytics/collect',
        '/search', '/colleges?q=delhi', '/exams?page=2', '/courses?level=ug', '/colleges/example/reviews']) {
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
