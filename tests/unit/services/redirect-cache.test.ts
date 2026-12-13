import { beforeEach, expect, it, vi } from 'vitest';
import { resolveRedirect } from '@/services/redirect.service';
import { markReadFailure } from '@/lib/db-read-context';

const mocks = vi.hoisted(() => ({
    rules: vi.fn(), exact: vi.fn(), patterns: vi.fn(),
    entries: new Map<string, unknown>(),
}));
vi.mock('@/db/repositories/site.repository', () => ({
    listActiveRedirectRules: mocks.rules,
    findExactRedirect: mocks.exact,
    listRegexRedirects: mocks.patterns,
}));
vi.mock('next/cache', () => ({
    unstable_cache: (load: () => Promise<unknown>, keys: string[], options: { tags: string[] }) =>
        async (...args: unknown[]) => {
            expect(options.tags).toContain('redirects');
            const key = JSON.stringify([keys, args]);
            if (!mocks.entries.has(key)) mocks.entries.set(key, await load());
            return mocks.entries.get(key);
        },
}));

const exact = { source: '/old/path', destination: '/new', isRegex: false, statusCode: 308 };
const regex = { source: '^/old/(.*)$', destination: '/other/$1', isRegex: true, statusCode: 302 };

beforeEach(() => {
    mocks.entries.clear();
    vi.resetAllMocks();
});

it('shares one bounded lookup across arbitrary misses and gives exact matches priority', async () => {
    mocks.rules.mockResolvedValue([regex, exact]);
    expect(await resolveRedirect('OLD/path/')).toEqual({ destination: '/new', statusCode: 308, permanent: true });
    expect(await resolveRedirect('/old/example')).toEqual({ destination: '/other/example', statusCode: 302, permanent: false });
    for (let i = 0; i < 100; i++) expect(await resolveRedirect('/missing/' + i)).toBeNull();
    expect(mocks.rules).toHaveBeenCalledExactlyOnceWith(201);
    expect(mocks.entries.size).toBe(1);
    expect(mocks.exact).not.toHaveBeenCalled();
    expect(mocks.patterns).not.toHaveBeenCalled();
});

it('uses the full database lookup when there are too many rules', async () => {
    mocks.rules.mockResolvedValue(Array(201).fill(regex));
    mocks.exact.mockResolvedValueOnce(exact).mockResolvedValue(null);
    mocks.patterns.mockResolvedValue([regex]);
    expect((await resolveRedirect('/old/path'))?.destination).toBe('/new');
    expect((await resolveRedirect('/old/other'))?.destination).toBe('/other/other');
    expect(mocks.patterns).toHaveBeenCalledTimes(1);
});

it('does not cache an empty redirect table from an outage', async () => {
    mocks.rules.mockImplementationOnce(async () => { markReadFailure(); return []; }).mockResolvedValue([exact]);
    expect(await resolveRedirect('/old/path')).toBeNull();
    expect((await resolveRedirect('/old/path'))?.destination).toBe('/new');
    expect(mocks.rules).toHaveBeenCalledTimes(2);
});
