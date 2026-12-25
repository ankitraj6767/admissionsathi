import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
    list: vi.fn(), count: vi.fn(), updateOne: vi.fn(), updateMany: vi.fn(), exec: vi.fn(), connect: vi.fn(),
}));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/system.model', () => ({ Notification: { updateOne: mock.updateOne, updateMany: mock.updateMany } }));
vi.mock('@/db/repositories/base.repository', () => ({ findLean: mock.list, countDocs: mock.count }));

import { Notification } from '@/db/models/system.model';
import { countUnreadNotifications, listNotificationsForUser, markNotificationReadForUser, markNotificationsRead } from '@/db/repositories/system.repository';

const owner = '507f1f77bcf86cd799439011';
const row = '507f1f77bcf86cd799439012';
const scope = { user: owner, audience: 'user', channel: 'in_app', state: 'sent' };

beforeEach(() => {
    vi.resetAllMocks();
    mock.updateOne.mockReturnValue({ exec: mock.exec });
    mock.updateMany.mockReturnValue({ exec: mock.exec });
    mock.exec.mockResolvedValue({ modifiedCount: 1 });
});

describe('notification inbox owner-scoped repository', () => {
    it.each([[99_999, 100], [Infinity, 30], [0, 1], [40, 40]])('projects only inbox display fields, with limit %s bounded to %s', async (input, limit) => {
        await listNotificationsForUser(owner, input);
        expect(mock.list).toHaveBeenCalledExactlyOnceWith(Notification, scope, {
            sort: { createdAt: -1, _id: -1 }, limit,
            projection: { _id: 1, title: 1, body: 1, actionUrl: 1, readAt: 1, createdAt: 1 },
        });
    });

    it('counts null and missing read timestamps using the same visibility predicate', async () => {
        await countUnreadNotifications(owner);
        expect(mock.count).toHaveBeenCalledExactlyOnceWith(Notification, { ...scope, readAt: null });
    });

    it('marks with an atomic first-read guard and owner/id predicate, not a read-then-write', async () => {
        await Promise.all([markNotificationReadForUser(owner, row), markNotificationReadForUser(owner, row)]);
        expect(mock.updateOne).toHaveBeenCalledTimes(2);
        for (const call of mock.updateOne.mock.calls) {
            expect(call).toEqual([{ ...scope, _id: row, readAt: null }, { $set: { readAt: expect.any(Date) } }]);
        }
    });

    it('does not mutate anything for explicit empty ids, but retains explicit internal mark-all semantics', async () => {
        expect(await markNotificationsRead(owner, [])).toBe(0);
        expect(mock.connect).not.toHaveBeenCalled();
        expect(mock.updateMany).not.toHaveBeenCalled();
        expect(await markNotificationsRead(owner)).toBe(1);
        expect(mock.updateMany).toHaveBeenCalledExactlyOnceWith({ ...scope, readAt: null }, { $set: { readAt: expect.any(Date) } });
    });

    it('constrains an explicit list to its exact ids along with live owner scope', async () => {
        expect(await markNotificationsRead(owner, [row])).toBe(1);
        expect(mock.updateMany).toHaveBeenCalledExactlyOnceWith({ ...scope, readAt: null, _id: { $in: [row] } }, { $set: { readAt: expect.any(Date) } });
    });
});
