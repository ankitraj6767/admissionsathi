import { describe, expect, it } from 'vitest';
import { mongoose } from '@/db/connect';
import { AnalyticsEvent } from '@/db/models/system.model';
import { aggregateTopPages } from '@/db/repositories/analytics.repository';

describe('historical analytics public-path aggregation', () => {
    it('filters private, encoded and malformed legacy paths before ranking, without changing records', async () => {
        const collection = mongoose.connection.db!.collection(AnalyticsEvent.collection.name);
        const date = new Date();
        const since = new Date(date.getTime() - 60_000);
        const publicPaths = [
            '/colleges/fixture?q=private-query#private-fragment', '/colleges/fixture#hash?query', '/colleges/fixture',
            '/courses/b-tech', '/courses/b-tech?anything', '/', '/?utm_source=public',
            '/education-loans/fixture-bank', '/login-guide',
        ];
        const excluded: unknown[] = [
            '/admin/users/synthetic-private-id', '/ADMIN/leads/synthetic-private-id',
            '/dashboard/saved', '/account', '/newsletter/confirm/private-id', '/resource-access/fixture',
            '/compare-colleges', '/college-match?budget=123456', '/filtered/college-match?budget=123456', '/admission-planner', '/college-decision', '/education-loans/calculator',
            '/education-loans/ELIGIBILITY/fixture', '/%61dmin/users/id', '/%2561dmin', '/public/%2Fadmin',
            '/foo/../admin', '/foo//admin', '/foo\\admin', '//elsewhere.example', 'https://elsewhere.example',
            '/colleges/fixture\n', '/colleges/K', '/' + 'x'.repeat(400), '', null, 23, ['/courses/b-tech'], { path: '/' },
        ];
        const documents = [
            ...publicPaths.map(path => ({ name: 'page_view', path, createdAt: date })),
            // Each excluded path dominates the legitimate counts, so a filter
            // applied only after grouping/top-N would incorrectly return none.
            ...excluded.flatMap(path => Array.from({ length: 5 }, () => ({name:'page_view',path,createdAt:date}))),
            { name: 'page_view', createdAt: date },
            { name: 'article_view', path: '/colleges/fixture', createdAt: date },
            { name: 'page_view', path: '/obsolete', createdAt: new Date(since.getTime() - 1) },
        ];
        await collection.insertMany(documents);
        const result = await aggregateTopPages(since, 3);
        expect(result).toEqual([
            { _id: '/colleges/fixture', count: 3 },
            { _id: '/', count: 2 },
            { _id: '/courses/b-tech', count: 2 },
        ]);
        expect(await aggregateTopPages(since, 10)).toEqual([
            ...result,
            { _id: '/education-loans/fixture-bank', count: 1 },
            { _id: '/login-guide', count: 1 },
        ]);
        expect(await collection.countDocuments({})).toBe(documents.length);
    });
});
