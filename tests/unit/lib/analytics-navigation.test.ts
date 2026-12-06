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

async function send(body: unknown) {
    const request = new Request('http://localhost/api/analytics/collect', {
        method: 'POST',
        body: JSON.stringify(body),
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
