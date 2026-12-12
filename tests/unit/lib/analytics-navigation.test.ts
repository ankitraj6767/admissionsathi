import type { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/analytics/collect/route';
import { MAX_ANALYTICS_BATCH_EVENTS } from '@/lib/analytics/events';

const mocks = vi.hoisted(() => ({
    actor: vi.fn(),
    record: vi.fn(),
    recordNavigation: vi.fn(),
    increment: vi.fn(),
    autocomplete: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mocks.actor }));
vi.mock('@/services/analytics-collector.service', () => ({
    recordAnalyticsEvent: mocks.record,
    recordAnalyticsEvents: mocks.recordNavigation,
    incrementViewCount: mocks.increment,
    recordAutocompleteQueries: mocks.autocomplete,
}));

const page = { name: 'page_view', path: '/articles/example?tag=syntax' };
const content = {
    name: 'article_view',
    path: '/articles/example',
    entityType: 'article',
    entityId: 'fixture',
};

async function send(body: unknown, cookie = 'authjs.session-token=fixture') {
    const request = new Request('http://localhost/api/analytics/collect', {
        method: 'POST',
        body: JSON.stringify(body),
        headers: cookie ? { Cookie: cookie } : undefined,
    }) as NextRequest;
    expect((await POST(request)).status).toBe(204);
}

describe('first-party navigation collection', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.actor.mockResolvedValue({ id: 'viewer' });
        mocks.record.mockResolvedValue(undefined);
        mocks.recordNavigation.mockResolvedValue(undefined);
        mocks.increment.mockResolvedValue(undefined);
    });

    it('passes a search batch to the insights writer once without attaching the actor', async () => {
        const search = { name: 'search', properties: { term: 'Delhi', scope: 'autocomplete', results: 2 } };
        await send({ events: [page, search] });
        expect(mocks.autocomplete).toHaveBeenCalledExactlyOnceWith([page, search]);
    });

    it('still records a legacy single and its content counter', async () => {
        await send(content);
        expect(mocks.actor).toHaveBeenCalledTimes(1);
        expect(mocks.record).toHaveBeenCalledExactlyOnceWith({ ...content, userId: 'viewer' });
        expect(mocks.increment).toHaveBeenCalledExactlyOnceWith('article', 'fixture');
    });

    it('keeps both records and one counter with a single actor lookup', async () => {
        await send({ navigation: [content, page] });
        expect(mocks.actor).toHaveBeenCalledTimes(1);
        expect(mocks.record).not.toHaveBeenCalled();
        expect(mocks.recordNavigation).toHaveBeenCalledExactlyOnceWith([
            { ...content, userId: 'viewer' },
            { ...page, userId: 'viewer' },
        ]);
        expect(mocks.increment).toHaveBeenCalledExactlyOnceWith('article', 'fixture');
    });

    it('records cookie-free navigation without resolving Auth.js', async () => {
        const anonymousContent = { ...content, anonymousId: 'guest', sessionId: 'tab' };
        const anonymousPage = { ...page, anonymousId: 'guest', sessionId: 'tab' };
        await send({ navigation: [anonymousContent, anonymousPage] }, '');
        expect(mocks.actor).not.toHaveBeenCalled();
        expect(mocks.record).not.toHaveBeenCalled();
        expect(mocks.recordNavigation).toHaveBeenCalledExactlyOnceWith([
            { ...anonymousContent, userId: undefined },
            { ...anonymousPage, userId: undefined },
        ]);
        expect(mocks.increment).toHaveBeenCalledExactlyOnceWith('article', 'fixture');
    });

    it.each([
        '__Secure-authjs.session-token.0=first; __Secure-authjs.session-token.1=second',
        'unrelated=present; authjs.session-token=fixture',
    ])('resolves Auth.js session cookies (%s)', async (cookie) => {
        await send(page, cookie);
        expect(mocks.actor).toHaveBeenCalledTimes(1);
        expect(mocks.record).toHaveBeenCalledExactlyOnceWith({ ...page, userId: 'viewer' });
    });

    it('leaves requests with unrelated cookies anonymous', async () => {
        await send(page, '_ga=fixture; authjs.csrf-token=fixture');
        expect(mocks.actor).not.toHaveBeenCalled();
        expect(mocks.record).toHaveBeenCalledExactlyOnceWith({ ...page, userId: undefined });
    });

    it('does not trust a client-supplied user ID for cookie-free analytics', async () => {
        await send({ ...page, userId: 'unverified' }, '');
        expect(mocks.actor).not.toHaveBeenCalled();
        expect(mocks.record).toHaveBeenCalledExactlyOnceWith({ ...page, userId: undefined });
    });

    it('does not process mismatched, unsupported or oversized batches', async () => {
        await send({ navigation: [page, { ...content, path: '/articles/other' }] });
        await send({ navigation: [page, { ...content, name: 'article_save' }] });
        await send({ navigation: [page, content, content] });
        expect(mocks.actor).not.toHaveBeenCalled();
        expect(mocks.record).not.toHaveBeenCalled();
        expect(mocks.recordNavigation).not.toHaveBeenCalled();
        expect(mocks.increment).not.toHaveBeenCalled();
    });

    it('keeps the content counter on a partial or failed bulk insert without retrying records', async () => {
        mocks.actor.mockRejectedValueOnce(new Error('no authenticated actor'));
        mocks.recordNavigation.mockRejectedValueOnce(new Error('bulk insert unavailable'));
        await send({ navigation: [page, content] });
        expect(mocks.recordNavigation).toHaveBeenCalledExactlyOnceWith([
            { ...page, userId: undefined },
            { ...content, userId: undefined },
        ]);
        expect(mocks.record).not.toHaveBeenCalled();
        expect(mocks.increment).toHaveBeenCalledExactlyOnceWith('article', 'fixture');
    });

    it('stores a mixed browser batch with one actor lookup and one bulk insert', async () => {
        const college = { name: 'college_view', path: '/colleges/example', entityType: 'college', entityId: 'abc' };
        const click = { name: 'whatsapp_click', path: '/colleges/example' };
        await send({ events: [page, content, click, college, { properties: {} }] });

        expect(mocks.actor).toHaveBeenCalledTimes(1);
        expect(mocks.recordNavigation).toHaveBeenCalledExactlyOnceWith(
            [page, content, click, college].map((event) => ({ ...event, userId: 'viewer' })),
        );
        expect(mocks.increment).toHaveBeenCalledWith('article', 'fixture');
        expect(mocks.increment).toHaveBeenCalledWith('college', 'abc');
        expect(mocks.increment).toHaveBeenCalledTimes(2);
    });

    it('ignores an oversized browser batch before any actor or database work', async () => {
        await send({ events: Array(MAX_ANALYTICS_BATCH_EVENTS + 1).fill(page) });
        expect(mocks.actor).not.toHaveBeenCalled();
        expect(mocks.record).not.toHaveBeenCalled();
        expect(mocks.recordNavigation).not.toHaveBeenCalled();
    });
});
