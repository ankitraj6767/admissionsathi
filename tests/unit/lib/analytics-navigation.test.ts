import type { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '@/app/api/analytics/collect/route';

const mocks = vi.hoisted(() => ({
    actor: vi.fn(),
    record: vi.fn(),
    increment: vi.fn(),
}));

vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mocks.actor }));
vi.mock('@/services/analytics.service', () => ({
    recordAnalyticsEvent: mocks.record,
    incrementViewCount: mocks.increment,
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
        mocks.increment.mockResolvedValue(undefined);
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
        expect(mocks.record).toHaveBeenCalledTimes(2);
        expect(mocks.record).toHaveBeenCalledWith({ ...content, userId: 'viewer' });
        expect(mocks.record).toHaveBeenCalledWith({ ...page, userId: 'viewer' });
        expect(mocks.increment).toHaveBeenCalledExactlyOnceWith('article', 'fixture');
    });

    it('records cookie-free navigation without resolving Auth.js', async () => {
        const anonymousContent = { ...content, anonymousId: 'guest', sessionId: 'tab' };
        const anonymousPage = { ...page, anonymousId: 'guest', sessionId: 'tab' };
        await send({ navigation: [anonymousContent, anonymousPage] }, '');
        expect(mocks.actor).not.toHaveBeenCalled();
        expect(mocks.record.mock.calls).toEqual([
            [{ ...anonymousContent, userId: undefined }],
            [{ ...anonymousPage, userId: undefined }],
        ]);
        expect(mocks.increment).toHaveBeenCalledExactlyOnceWith('article', 'fixture');
    });

    it.each([
        '__Secure-authjs.session-token.0=first; __Secure-authjs.session-token.1=second',
        'unrelated=present',
    ])('leaves cookie-bearing requests to the existing session resolver (%s)', async (cookie) => {
        await send(page, cookie);
        expect(mocks.actor).toHaveBeenCalledTimes(1);
        expect(mocks.record).toHaveBeenCalledExactlyOnceWith({ ...page, userId: 'viewer' });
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
        expect(mocks.increment).not.toHaveBeenCalled();
    });

    it('still records the second event if the first fails', async () => {
        mocks.actor.mockRejectedValueOnce(new Error('no authenticated actor'));
        mocks.record.mockRejectedValueOnce(new Error('page event unavailable'));
        await send({ navigation: [page, content] });
        expect(mocks.record).toHaveBeenCalledTimes(2);
        expect(mocks.record).toHaveBeenCalledWith({ ...content, userId: undefined });
        expect(mocks.increment).toHaveBeenCalledExactlyOnceWith('article', 'fixture');
    });
});
