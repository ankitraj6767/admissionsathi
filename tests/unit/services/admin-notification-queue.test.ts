import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionActor } from '@/lib/auth/rbac';
const mocks = vi.hoisted(() => ({ connect: vi.fn(), aggregate: vi.fn(), count: vi.fn(), rows: vi.fn(), group: vi.fn(), countExec: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mocks.connect }));
vi.mock('@/db/models/system.model', () => ({ Notification: { aggregate: mocks.aggregate, countDocuments: mocks.count } }));
import { adminNotificationQueueFilter, getAdminNotificationQueue } from '@/services/admin/notification-queue.service';
import { parseNotificationQueueQuery } from '@/lib/admin/notification-queue-query';
const actor: SessionActor = { id: 'staff', roles: ['admin'], permissions: ['notification.manage'], name: 'Staff', email: 'staff@example.invalid' };
const row = { _id: 'fixture', state: 'sent', channel: 'email', title: 'Fixture', body: 'Body', event: 'fixture', attempts: 1, lastError: '', hasProviderReceipt: true };
beforeEach(() => {
    vi.resetAllMocks();
    mocks.aggregate.mockImplementation((pipeline: object[]) => ({ option: () => ({ exec: Object.hasOwn(pipeline[0], '$group') ? mocks.group : mocks.rows }) }));
    mocks.count.mockReturnValue({ maxTimeMS: () => ({ exec: mocks.countExec }) });
    mocks.rows.mockResolvedValue([row]);
    mocks.group.mockResolvedValue([{ _id: 'sent', count: 2 }, { _id: 'failed', count: 3 }, { _id: null, count: 1 }]);
    mocks.countExec.mockResolvedValue(1);
});
describe('admin notification queue scoped and bounded read', () => {
    it.each([{ ...actor, roles: ['student'] }, { ...actor, permissions: [] }])('rejects unauthorized before parsing or any read', async unauthorized => {
        await expect(getAdminNotificationQueue(unauthorized, { state: 'sent' })).rejects.toThrow('permission');
        expect(mocks.connect).not.toHaveBeenCalled();
        expect(mocks.aggregate).not.toHaveBeenCalled();
        expect(mocks.count).not.toHaveBeenCalled();
    });
    it('rejects invalid scalar, repeated or oversized params without widening access', async () => {
        for (const raw of [{ state: ['sent'] }, { state: 'unknown' }, { channel: 'invalid' }, { page: '10001' }, { page: '1e3' }, { page: ['1'] }, { state: { $ne: '' } }]) {
            expect(parseNotificationQueueQuery(raw)).toBeNull();
            await expect(getAdminNotificationQueue(actor, raw)).resolves.toEqual({ status: 'invalid' });
        }
        expect(mocks.connect).not.toHaveBeenCalled();
        expect(parseNotificationQueueQuery({ state: '', channel: '', page: '' })).toEqual({ state: undefined, channel: undefined, page: 1 });
        expect(parseNotificationQueueQuery({ state: 'sent', channel: 'email', page: '10000' })).toEqual({ state: 'sent', channel: 'email', page: 10000 });
    });
    it('keeps global all count distinct from active filters and sends only positive fields to view', async () => {
        const report = await getAdminNotificationQueue(actor, { state: 'sent', channel: 'email' });
        expect(report).toMatchObject({ status: 'ready', allTotal: 6, unknownCount: 1, counts: [{ _id: 'sent', count: 2 }, { _id: 'failed', count: 3 }], result: { items: [row], total: 1, page: 1, pageSize: 25 } });
        const filter = adminNotificationQueueFilter({ state: 'sent', channel: 'email', page: 1 });
        expect(filter).toEqual({ state: 'sent', channel: 'email', $expr: { $and: [{ $eq: ['$state', 'sent'] }, { $eq: ['$channel', 'email'] }] } });
        expect(mocks.count).toHaveBeenCalledWith(filter);
        const pipeline = mocks.aggregate.mock.calls[0][0];
        expect(pipeline.slice(0, 4)).toEqual([{ $match: filter }, { $sort: { createdAt: -1, _id: -1 } }, { $skip: 0 }, { $limit: 25 }]);
        expect(Object.keys(pipeline[4].$project).sort()).toEqual(['_id', 'state', 'channel', 'title', 'body', 'event', 'attempts', 'createdAt', 'sentAt', 'lastError', 'hasProviderReceipt'].sort());
        expect(pipeline[4].$project).not.toHaveProperty('providerReceiptId');
    });
    it('reuses total grouped all count without redundant unfiltered count and fails closed on inconsistent or unavailable reads', async () => {
        mocks.rows.mockResolvedValue(Array(6).fill(row));
        await expect(getAdminNotificationQueue(actor, {})).resolves.toMatchObject({ status: 'ready', allTotal: 6, result: { total: 6 } });
        expect(mocks.count).not.toHaveBeenCalled();
        mocks.rows.mockResolvedValueOnce([]);
        await expect(getAdminNotificationQueue(actor, {})).resolves.toEqual({ status: 'unavailable' });
        mocks.connect.mockRejectedValueOnce(new Error('DB unavailable'));
        await expect(getAdminNotificationQueue(actor, {})).resolves.toEqual({ status: 'unavailable' });
    });
});
