import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
    connect: vi.fn(), find: vi.fn(), select: vi.fn(), sort: vi.fn(), skip: vi.fn(),
    limit: vi.fn(), maxTimeMS: vi.fn(), lean: vi.fn(), exec: vi.fn(),
}));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/system.model', () => ({ Notification: { find: mock.find } }));
import { readOwnerNotificationPage } from '@/db/repositories/owner-notification-page.repository';

const owner = '507f1f77bcf86cd799439011';
const other = '507f1f77bcf86cd799439012';

beforeEach(() => {
    vi.resetAllMocks();
    for (const fn of [mock.find, mock.select, mock.sort, mock.skip, mock.limit, mock.maxTimeMS, mock.lean]) fn.mockReturnValue(mock);
    mock.exec.mockResolvedValue([]);
});

describe('strict owner inbox page', () => {
    it('reads bounded owner delivery-only all view using exact positive display projection', async () => {
        const rows = Array.from({ length: 41 }, (_, i) => ({ _id: String(i), title: 'Alert', body: 'Body' }));
        mock.exec.mockResolvedValueOnce(rows);
        expect(await readOwnerNotificationPage(owner, 2, 'all')).toEqual({ items: rows.slice(0, 40), hasNext: true });
        expect(mock.find).toHaveBeenCalledExactlyOnceWith({ user: owner, audience: 'user', channel: 'in_app', state: 'sent' });
        expect(mock.select).toHaveBeenCalledExactlyOnceWith('_id title body actionUrl readAt createdAt');
        expect(mock.sort).toHaveBeenCalledExactlyOnceWith({ createdAt: -1, _id: -1 });
        expect(mock.skip).toHaveBeenCalledExactlyOnceWith(40);
        expect(mock.limit).toHaveBeenCalledExactlyOnceWith(41);
        expect(mock.maxTimeMS).toHaveBeenCalledExactlyOnceWith(8_000);
    });

    it('applies unread filter to exact owner scope before limit/offset and never reads foreign ones', async () => {
        expect(await readOwnerNotificationPage(other, 200, 'unread')).toEqual({ items: [], hasNext: false });
        expect(mock.find).toHaveBeenCalledExactlyOnceWith({ user: other, audience: 'user', channel: 'in_app', state: 'sent', readAt: null });
        expect(mock.skip).toHaveBeenCalledExactlyOnceWith(7960);
    });

    it.each([['bad', 1, 'all'], [owner, 0, 'all'], [owner, 201, 'all'], [owner, 1, 'other']])('rejects invalid scope before touching database', async (id, page, view) => {
        await expect(readOwnerNotificationPage(id as string, page as number, view as 'all' | 'unread')).rejects.toThrow('Invalid inbox page scope');
        expect(mock.connect).not.toHaveBeenCalled();
        expect(mock.find).not.toHaveBeenCalled();
    });

    it('propagates a database read failure instead of falsely reporting an empty inbox', async () => {
        mock.exec.mockRejectedValueOnce(new Error('database unavailable'));
        await expect(readOwnerNotificationPage(owner, 1, 'unread')).rejects.toThrow('database unavailable');
    });
});
