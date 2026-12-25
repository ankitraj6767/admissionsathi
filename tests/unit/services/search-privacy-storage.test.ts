import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ events: vi.fn(), event: vi.fn(), queries: vi.fn(), query: vi.fn() }));
vi.mock('@/db/repositories/system.repository', () => ({
    createAnalyticsEvent: mocks.event, createAnalyticsEvents: mocks.events,
    createSearchQueries: mocks.queries, createSearchQuery: mocks.query,
    findSynonymsForTerm: vi.fn(), listAllSynonyms: vi.fn(), listRecentSearchQueries: vi.fn(),
}));
import { recordAnalyticsEvent, recordAnalyticsEvents, recordAutocompleteQueries } from '@/services/analytics-collector.service';
import { logSearchQuery, getSearchExamples } from '@/services/search.service';
beforeEach(() => vi.clearAllMocks());
describe('server analytics storage defence', () => {
    const payload = { name: 'search', path: '/search?q=private', referrer: 'https://example.com/search?q=private', anonymousId: 'secret-id', sessionId: 'secret-session', userId: '507f1f77bcf86cd799439011', properties: { term: 'private', scope: 'autocomplete', results: 3, extra: 'private' } };
    it('reduces both query-log writers to anonymous topic and count, not identifiers', async () => {
        await logSearchQuery({ term: 'private', resultCount: 3, userId: payload.userId, anonymousId: 'secret-id', scope: 'autocomplete' });
        await recordAutocompleteQueries([payload]);
        const expected = { term: 'Other search', normalizedTerm: 'other search', resultCount: 3, zeroResults: false, scope: 'autocomplete' };
        expect(mocks.query).toHaveBeenCalledExactlyOnceWith(expected);
        expect(mocks.queries).toHaveBeenCalledExactlyOnceWith([expected]);
    });
    it('sanitizes direct legacy analytics events as well as batches', async () => {
        await recordAnalyticsEvent(payload);
        await recordAnalyticsEvents([payload, { name: 'page_view', path: '/search?q=private', referrer: 'https://example.com/private?token=secret' }]);
        expect(mocks.event).toHaveBeenCalledExactlyOnceWith({ name: 'search', properties: { term: 'Other search', scope: 'autocomplete', results: 3 } });
        expect(mocks.events).toHaveBeenCalledExactlyOnceWith([{
            name: 'search', properties: { term: 'Other search', scope: 'autocomplete', results: 3 },
        }, expect.objectContaining({ path: '/search', referrer: 'https://example.com' })]);
    });
    it('shows only editorial examples without fetching visitor records', () => {
        expect(getSearchExamples(2)).toEqual(['IIT Delhi', 'IIM Bangalore']);
    });
});
