import { AsyncLocalStorage } from 'node:async_hooks';
import { expect, it, vi } from 'vitest';
import { config } from '@/proxy';

vi.mock('next-auth', () => ({ default: () => ({ auth: vi.fn() }) }));

it('leaves auth screens to their live server guards but always checks private routes', async () => {
    vi.stubGlobal('AsyncLocalStorage', AsyncLocalStorage);
    try {
        const { unstable_doesMiddlewareMatch } = await import('next/experimental/testing/server');
        const matches = (url: string, cookies?: Record<string, string>) => unstable_doesMiddlewareMatch({
            config: config as Parameters<typeof unstable_doesMiddlewareMatch>[0]['config'],
            url,
            cookies,
        });
        for (const path of ['/login?callbackUrl=/admin', '/signup']) {
            expect(matches(path)).toBe(false);
            expect(matches(path, { theme: 'dark' })).toBe(false);
            expect(matches(path, { 'authjs.session-token': 'token' })).toBe(false);
            expect(matches(path, { a: '1', '__Secure-authjs.session-token.0': 'part', b: '2' })).toBe(false);
        }
        for (const path of ['/admin', '/admin/users', '/dashboard', '/dashboard/saved']) {
            expect(matches(path)).toBe(true);
        }
        expect(matches('/colleges', { 'authjs.session-token': 'token' })).toBe(false);
    } finally {
        vi.unstubAllGlobals();
    }
});
