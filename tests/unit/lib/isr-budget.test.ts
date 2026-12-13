import { describe, expect, it, vi } from 'vitest';
import { cachePublicFirstPage } from '@/lib/cache';
import { markReadFailure } from '@/lib/db-read-context';
import { renderSitemapIndex, renderUrlSet } from '@/services/sitemap-xml';

const { entries } = vi.hoisted(() => ({ entries: new Map<string, unknown>() }));
vi.mock('next/cache', () => ({
    unstable_cache: (loader: (...args: unknown[]) => Promise<unknown>, keys: string[]) =>
        async (...args: unknown[]) => {
            const key = JSON.stringify([keys, args]);
            if (!entries.has(key)) entries.set(key, await loader(...args));
            return entries.get(key);
        },
}));
vi.mock('@/config/sitemap', () => ({
    SITEMAP_SHARDS: ['static', 'college-tabs', 'news'],
}));

describe('ISR write budget', () => {
    it('keeps the sitemap index stable over time and preserves real modification dates only', () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(new Date('2026-11-21T00:00:00Z'));
            const index = renderSitemapIndex();
            const rows = [{ url: '/colleges/sample' }, { url: '/news/real', lastModified: new Date('2026-11-20T10:00:00Z') }];
            const shard = renderUrlSet(rows);
            vi.setSystemTime(new Date('2026-11-27T00:00:00Z'));
            expect(renderSitemapIndex()).toBe(index);
            expect(index).toContain('/sitemaps/college-tabs.xml');
            expect(index).not.toContain('<lastmod>');
            expect(renderUrlSet(rows)).toBe(shard);
            expect(shard.match(/<lastmod>/g)).toHaveLength(1);
            expect(shard).toContain('<lastmod>2026-11-20T10:00:00.000Z</lastmod>');
        } finally {
            vi.useRealTimers();
        }
    });

    it('stores one canonical public list but never persists arbitrary filtered requests', async () => {
        entries.clear();
        type Filters = { page?: number; pageSize?: number; q?: string; sort?: string; hostel?: boolean; feeMax?: number; ownership?: string[] };
        const loader = vi.fn(async (input: Filters) => input);
        const read = cachePublicFirstPage(loader, 'bounded-search', {
            tags: ['colleges'], revalidate: 300, firstPage: { page: 1, pageSize: 12 }, defaultSort: 'relevance',
            emptyFilters: ['hostel', 'ownership'],
        });
        const first = { page: 1, pageSize: 12 };
        expect(await read(first)).toEqual(first);
        expect(await read({ ...first, sort: 'relevance', hostel: false, ownership: [] })).toEqual(first);
        expect(loader).toHaveBeenCalledTimes(1);
        for (let i = 0; i < 100; i++) {
            const filters = { ...first, q: 'search-' + i, page: i + 1 };
            expect(await read(filters)).toEqual(filters);
        }
        for (const filters of [{}, { ...first, pageSize: 10 }, { ...first, sort: 'ranking' }, { ...first, feeMax: 0 }, { ...first, hostel: true }]) {
            expect(await read(filters)).toEqual(filters);
        }
        expect(entries.size).toBe(1);
    });

    it('shares only the matching single catalog directory, including during concurrent misses', async () => {
        entries.clear();
        type Filters = {
            page: number; pageSize: number; courseId?: string; examId?: string; sort?: string;
            q?: string; hostel?: boolean; excludeLaw2027Demo?: boolean; excludeManagementDemo?: string;
        };
        const first = { page: 1, pageSize: 12 };
        const loader = vi.fn(async (filters: Filters) => filters);
        const read = cachePublicFirstPage(loader, 'directories', {
            tags: ['colleges'], firstPage: first, revalidate: 300, defaultSort: 'relevance',
            singleIdFilters: ['courseId', 'examId'], emptyFilters: ['hostel'],
        });
        const id = 'a'.repeat(24);
        const course = { ...first, courseId: id };
        const exam = { ...first, examId: id };
        await Promise.all([read(course), read({ ...course, sort: 'relevance', hostel: false })]);
        expect(await read(course)).toEqual(course);
        expect(loader).toHaveBeenCalledTimes(1);
        expect(await read(exam)).toEqual(exam);
        expect(await read({ ...course, courseId: 'b'.repeat(24) })).toHaveProperty('courseId', 'b'.repeat(24));
        expect(await read(first)).toEqual(first);
        for (const filters of [
            { ...course, examId: id }, { ...course, courseId: 'unknown' }, { ...course, page: 2 },
            { ...course, q: 'math' }, { ...course, hostel: true }, { ...course, sort: 'ranking' },
            { ...exam, excludeLaw2027Demo: true }, { ...exam, excludeManagementDemo: 'cat' },
        ]) expect(await read(filters)).toEqual(filters);
        expect(entries.size).toBe(4);
    });

    it('does not persist graceful database outage results on either path', async () => {
        entries.clear();
        const read = cachePublicFirstPage(async (_filters: { page?: number; pageSize?: number; q?: string }) => {
            markReadFailure();
            return [];
        }, 'outage-search', { tags: [], revalidate: 300, firstPage: { page: 1, pageSize: 12 } });
        expect(await read({ page: 1, pageSize: 12 })).toEqual([]);
        expect(await read({ page: 1, pageSize: 12, q: 'filtered' })).toEqual([]);
        expect(entries.size).toBe(0);
    });
});
