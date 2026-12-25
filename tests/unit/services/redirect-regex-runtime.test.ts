import { beforeEach, describe, expect, it, vi } from 'vitest';
import { normalisePath, resolveRedirect, recordRedirectHit } from '@/services/redirect.service';

const mocks = vi.hoisted(() => ({ rules: vi.fn(), exact: vi.fn(), patterns: vi.fn(), hit: vi.fn(async () => undefined) }));
vi.mock('@/db/repositories/site.repository', () => ({
    listActiveRedirectRules: mocks.rules, findExactRedirect: mocks.exact,
    listRegexRedirects: mocks.patterns, incrementRedirectHitBySource: mocks.hit,
}));
vi.mock('@/lib/cache', () => ({ CACHE_TAGS: { redirects: 'redirects' }, CACHE_TTL: { medium: 60 }, cached: (load: unknown) => load }));

const bad = { source: '^/old/(a+)+$', destination: '/bad', isRegex: true, statusCode: 301 };
const safe = { source: '^/old/(.*)$', destination: '/new/$1', isRegex: true, statusCode: 302 };
describe('redirect runtime guard', () => {
    beforeEach(() => vi.clearAllMocks());

    it('skips invalid legacy rules and preserves later safe captures and exact priority', async () => {
        mocks.rules.mockResolvedValue([bad, safe, { source: '/old/exact', destination: '/exact', isRegex: false, statusCode: 308 }]);
        expect(await resolveRedirect('/old/exact')).toEqual({ destination: '/exact', statusCode: 308, permanent: true });
        // Input would be catastrophic against the rejected pattern; the unsafe
        // pattern is never compiled. The safe terminal wildcard handles it.
        const path = '/old/' + 'a'.repeat(1000) + '!';
        expect((await resolveRedirect(path))?.destination).toBe('/new/' + 'a'.repeat(1000) + '!');
    });

    it('bounds input before any reads/hit writes, and preserves ordinary normalization', async () => {
        const oversized = '/old/' + 'a'.repeat(500_000);
        expect(await resolveRedirect(oversized)).toBeNull();
        expect(await resolveRedirect('/old/abc\n')).toBeNull();
        recordRedirectHit(oversized);
        expect(mocks.rules).not.toHaveBeenCalled();
        expect(mocks.hit).not.toHaveBeenCalled();
        expect(normalisePath('OLD/Foo////')).toBe('/old/foo');
    });

    it('applies safe-runtime rules on full lookup fallback and disallows external results', async () => {
        mocks.rules.mockResolvedValue(Array(201).fill(safe));
        mocks.exact.mockResolvedValue(null);
        mocks.patterns.mockResolvedValue([bad, { ...safe, destination: '/$1' }, safe]);
        expect((await resolveRedirect('/old//evil.test'))?.destination).toBe('/new//evil.test');
        expect(mocks.patterns).toHaveBeenCalledTimes(1);
    });
});
