import { beforeEach, describe, expect, it, vi } from 'vitest';
import { listResourceDocs, countByStatus } from '@/services/admin/crud.service';
import { ADMIN_RESOURCES } from '@/config/admin-resources';

const mock = vi.hoisted(() => ({ read: vi.fn(), counts: vi.fn() }));
vi.mock('@/db/repositories/admin.repository', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    paginateAdminDocs: mock.read, aggregateAdminStatusCounts: mock.counts,
}));
vi.mock('@/lib/cache', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    cached: (fn: unknown) => fn,
}));
beforeEach(() => {
    mock.read.mockResolvedValue({ items: [], page: 1, pageSize: 20, totalPages: 1, total: 0, hasNext: false, hasPrev: false });
    mock.counts.mockResolvedValue([{ _id: 'approved', count: 5 }, { _id: null, count: 1 }]);
});
describe('admin list service', () => {
    it('applies review moderation status to the actual query and stable global sort', async () => {
        await listResourceDocs(ADMIN_RESOURCES.reviews, { status: 'approved', sort: 'ratings.overall', order: 'desc' });
        expect(mock.read).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ filter: { moderationStatus: 'approved' }, sort: { 'ratings.overall': -1, _id: 1 } }));
        expect(await countByStatus(ADMIN_RESOURCES.reviews)).toEqual({ approved: 5 });
        expect(mock.counts).toHaveBeenCalledWith(expect.anything(), 'moderationStatus');
    });
    it('does not expose arbitrary query sort/status and propagates strict read outage', async () => {
        mock.read.mockRejectedValueOnce(new Error('DB unavailable'));
        await expect(listResourceDocs(ADMIN_RESOURCES.reviews, { status: 'not-valid', sort: 'passwordHash' })).rejects.toThrow('DB unavailable');
        expect(mock.read).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ filter: {}, sort: { createdAt: -1, _id: 1 } }));
    });
});
