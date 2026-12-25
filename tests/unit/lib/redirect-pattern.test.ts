import { describe, expect, it, vi } from 'vitest';
import { activeRedirectRuleError, boundedRedirectPath, compileRedirectPattern, MAX_REDIRECT_PATH_LENGTH, resolveRedirectPattern } from '@/lib/redirect-pattern';

describe('conservative anchored redirect grammar', () => {
    it.each([
        ['^/old/(.*)$', '/old/college/x', '/new/$1', '/new/college/x'],
        ['^/old/(.+)$', '/old/college/x', '/new/$1', '/new/college/x'],
        ['^/old/([^/]+)$', '/old/slug', '/new/$1', '/new/slug'],
        ['^/old/([^\\/]+)$', '/old/slug', '/new/$1', '/new/slug'],
        ['^/old/([a-zA-Z0-9_.-]+)/([0-9]{4})$', '/old/slug-x/2026', '/new/$1/$2', '/new/slug-x/2026'],
        ['^/old/(\\d+)/?$', '/old/2026', '/new/$1', '/new/2026'],
        ['^/old/(.*)\\.html$', '/old/nested/article.html', '/articles/$1', '/articles/nested/article'],
        ['^/old/post-([0-9]+)$', '/old/post-42', '/article/$1', '/article/42'],
        ['^\\/old\\/(\\w+)$', '/old/abc_123', '/new/$1', '/new/abc_123'],
        ['^/legacy$', '/legacy', '/new', '/new'],
        ['^/old/.*$', '/old/anything', '/new', '/new'],
    ])('preserves %s', (pattern, source, destination, expected) => {
        expect(compileRedirectPattern(pattern)).not.toBeNull();
        expect(resolveRedirectPattern(pattern, source, destination)).toBe(expected);
    });

    it.each([
        '^/old/(a+)+$', '^/old/(a|aa)+$', '^/old/([a-z]+)+$', '^/old/(.*)(.*)$',
        '^/old/(.*)/(.+)$', '^/old/(a?)+$', '^/old/(a*)*$', '^/old/([a-z]+)\\1$',
        '^/old/(?=.+)$', '^/old/(?!x)$', '^/old/(?<=x)$', '^/old/(?<capture>.*)$',
        '^/old/(?:.*)$', '^/old/[^/]+[^/]+$', '^/old/([.-0]+)/(.*)$',
        '^/old/([^a]+)$', '^/old/(\\s+)$', '^/old/([a-z]{1,1000})$',
        '^/old/([^/]+?)$', '/old/(.*)$', '^/old/(.*)', '^/old/(.*)$|^/other/(.*)$',
        '^/old/([a-z]+)?$', '^/old/' + 'x'.repeat(513) + '$',
    ])('rejects %s before compiling or matching long hostile input', pattern => {
        // Grammar checks happen before the engine constructor. Never execute
        // the unsafe pattern even in this regression test.
        const spy = vi.spyOn(globalThis, 'RegExp');
        try {
            expect(compileRedirectPattern(pattern)).toBeNull();
            expect(spy).not.toHaveBeenCalled();
        } finally { spy.mockRestore(); }
    });

    it('preserves useful replacement tokens while bounding expansion and guarding final paths', () => {
        expect(resolveRedirectPattern('^/old/([^/]+)$', '/old/a', '/new/$10/$$/$&')).toBe('/new/a0/$//old/a');
        expect(resolveRedirectPattern('^/old/(.*)$', '/old//evil.test', '/$1')).toBeNull();
        expect(resolveRedirectPattern('^/old/(.*)$', '/old/%2fevil.test', '/$1')).toBeNull();
        expect(resolveRedirectPattern('^/old/(.*)$', '/old/abc', 'https://evil.test/$1')).toBeNull();
        expect(resolveRedirectPattern('^/old/(.*)$', '/old/' + 'a'.repeat(2000), '/new/' + '$1'.repeat(10))).toBeNull();
        expect(resolveRedirectPattern('^/old/(.*)$', '/old/' + 'a'.repeat(500_000), '/new/$1')).toBeNull();
        expect(boundedRedirectPath('a'.repeat(MAX_REDIRECT_PATH_LENGTH + 1))).toBe(false);
        expect(boundedRedirectPath('/x\nattack')).toBe(false);
    });

    it('requires safe active rules but permits disabling old invalid ones', () => {
        const bad = { source: '^/old/(a+)+$', destination: '/new/$1', isRegex: true };
        expect(activeRedirectRuleError({ ...bad, status: 'active' })?.field).toBe('source');
        expect(activeRedirectRuleError({ ...bad, status: 'inactive' })).toBeNull();
        expect(activeRedirectRuleError({ ...bad, status: 'archived' })).toBeNull();
        expect(activeRedirectRuleError({ ...bad, isRegex: 'true' })?.field).toBe('source');
        expect(activeRedirectRuleError({ ...bad, source: '^/old/(.*)$' })).toBeNull();
        expect(activeRedirectRuleError({ ...bad, source: '^/old/(.*)$', destination: '//evil.test' })?.field).toBe('destination');
        expect(activeRedirectRuleError({ source: '/old', destination: '/new', isRegex: false, status: 'active' })).toBeNull();
    });
});
