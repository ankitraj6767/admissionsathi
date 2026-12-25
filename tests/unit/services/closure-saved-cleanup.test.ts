import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ current: vi.fn(), list: vi.fn(), remain: vi.fn(), finish: vi.fn(), candidates: vi.fn(), remove: vi.fn(), anonymise: vi.fn() }));
vi.mock('@/db/repositories/closure-saved-cleanup.repository', () => ({
    currentClosureCleanup: mock.current, listClosureSavedBatch: mock.list, closureSavedItemsRemain: mock.remain,
    finishClosureSavedCleanup: mock.finish, listPendingClosureCleanup: mock.candidates,
}));
vi.mock('@/services/saved.service', () => ({ removeSavedItem: mock.remove }));
vi.mock('@/db/repositories/user.repository', () => ({ anonymiseUser: mock.anonymise, updateUser: vi.fn() }));
vi.mock('@/db/repositories/owner-profile.repository', () => ({ readOwnerProfile: vi.fn(), updateOwnerProfile: vi.fn(), activeProfileState: vi.fn(), activeProfileCity: vi.fn() }));
vi.mock('@/services/account-export.service', () => ({ buildAccountExport: vi.fn() }));
import { cleanupClosureSavedItems, retryPendingClosureSavedCleanup } from '@/services/closure-saved-cleanup.service';
import { closeAccount } from '@/services/account.service';

const id = '507f1f77bcf86cd799439011', ticket = { ownerId: id, closedAt: new Date('2030-01-01T00:00:00Z') };
beforeEach(() => {
    vi.resetAllMocks();
    mock.current.mockResolvedValue(true);
    mock.list.mockResolvedValue(['row-a', 'row-b']);
    mock.remove.mockResolvedValue(true);
    mock.remain.mockResolvedValue(false);
    mock.finish.mockResolvedValue(true);
    mock.candidates.mockResolvedValue([ticket]);
    mock.anonymise.mockResolvedValue(ticket);
});

describe('explicit closure cleanup bounded retry', () => {
    it('checks exact current marker first and refuses stale tickets without any saved delete', async () => {
        mock.current.mockResolvedValue(false);
        expect(await cleanupClosureSavedItems(ticket)).toBe('skipped');
        expect(mock.list).not.toHaveBeenCalled();
        expect(mock.remove).not.toHaveBeenCalled();
        expect(mock.finish).not.toHaveBeenCalled();
    });
    it('uses the exact same owner for every row and completes only after strict empty read', async () => {
        expect(await cleanupClosureSavedItems(ticket)).toBe('completed');
        expect(mock.remove.mock.calls).toEqual([[id, 'row-a'], [id, 'row-b']]);
        expect(mock.remain).toHaveBeenCalledWith(ticket);
        expect(mock.finish).toHaveBeenCalledOnce();
    });
    it('retains marker when more rows or a read/delete failure remains, then idempotently retries', async () => {
        mock.remain.mockResolvedValueOnce(true);
        expect(await cleanupClosureSavedItems(ticket)).toBe('pending');
        mock.remove.mockRejectedValueOnce(new Error('private DB content'));
        expect(await cleanupClosureSavedItems(ticket)).toBe('failed');
        expect(mock.finish).not.toHaveBeenCalled();
        mock.list.mockResolvedValueOnce([]);
        expect(await retryPendingClosureSavedCleanup()).toEqual({ processed: 1, completed: 1, pending: 0, skipped: 0, failed: 0 });
        expect(mock.finish).toHaveBeenCalledExactlyOnceWith(ticket);
    });
    it('never reports irreversible closure failed after ancillary cleanup fails', async () => {
        mock.list.mockRejectedValueOnce(new Error('private failure'));
        expect(await closeAccount(id)).toEqual({ savedCleanupPending: true });
        expect(mock.anonymise).toHaveBeenCalledExactlyOnceWith(id);
        expect(mock.finish).not.toHaveBeenCalled();
        mock.anonymise.mockRejectedValueOnce(new Error('closure not authorized'));
        mock.remove.mockClear();
        await expect(closeAccount(id)).rejects.toThrow('closure not authorized');
        expect(mock.remove).not.toHaveBeenCalled();
    });
    it('does not enroll legacy records after scan fail, reports only counts', async () => {
        mock.candidates.mockRejectedValueOnce(new Error('private DB failure'));
        expect(await retryPendingClosureSavedCleanup()).toEqual({ processed: 0, completed: 0, pending: 0, skipped: 0, failed: 1 });
        expect(mock.remove).not.toHaveBeenCalled();
    });
});
