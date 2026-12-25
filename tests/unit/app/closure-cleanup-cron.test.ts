import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ queue: vi.fn(), cleanup: vi.fn() }));
vi.mock('@/lib/env', () => ({ env: { CRON_SECRET: 'secret-key' } }));
vi.mock('@/services/notification.service', () => ({ processNotificationQueue: mock.queue }));
vi.mock('@/services/closure-saved-cleanup.service', () => ({ retryPendingClosureSavedCleanup: mock.cleanup }));
import { GET } from '@/app/api/cron/notifications/route';
const request = (secret: string) => new NextRequest('http://localhost/api/cron/notifications', { headers: { authorization: `Bearer ${secret}` } });
beforeEach(() => {
    vi.resetAllMocks();
    mock.queue.mockResolvedValue({ processed: 0, sent: 0, failed: 0, cancelled: 0 });
    mock.cleanup.mockResolvedValue({ processed: 1, completed: 1, pending: 0, skipped: 0, failed: 0 });
});
describe('authenticated cron closure cleanup hook', () => {
    it('never invokes cleanup or the notification queue without exact bearer authorization', async () => {
        expect((await GET(request('incorrect!'))).status).toBe(401);
        // A same JS-length but different UTF-8 byte length must not throw.
        expect((await GET(request('sécret-key'))).status).toBe(401);
        expect(mock.cleanup).not.toHaveBeenCalled();
        expect(mock.queue).not.toHaveBeenCalled();
    });
    it('runs independently bounded closure retry with only status counts in auth result', async () => {
        const response = await GET(request('secret-key'));
        expect(response.status).toBe(200);
        expect(await response.json()).toMatchObject({ ok: true, sent: 0, closureCleanup: { processed: 1, completed: 1 } });
        expect(mock.cleanup).toHaveBeenCalledExactlyOnceWith();
        expect(mock.queue).toHaveBeenCalledExactlyOnceWith(25);
    });
});
