import { beforeEach, describe, expect, it, vi } from 'vitest';
import { withRetainedRecoveryOwner } from '@/db/repositories/owner-safety.repository';

const id = '6a647bb04a9a6303e5d22078';
const target = '6a647bb04a9a6303e5d22079';
const mock = vi.hoisted(() => ({ connect: vi.fn(), start: vi.fn(), update: vi.fn(), exec: vi.fn(), transaction: vi.fn(), end: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect, mongoose: { startSession: mock.start } }));
vi.mock('@/db/models/user.model', () => ({ User: { updateOne: mock.update } }));
const session = { withTransaction: mock.transaction, endSession: mock.end };
beforeEach(() => {
    mock.connect.mockResolvedValue(undefined);
    mock.start.mockResolvedValue(session);
    mock.update.mockReturnValue({ exec: mock.exec });
    mock.exec.mockResolvedValue({ matchedCount: 1 });
    mock.transaction.mockImplementation(async (fn: () => Promise<unknown>) => fn());
    mock.end.mockResolvedValue(undefined);
});

describe('transaction-scoped retained recovery owner', () => {
    it('conditionally writes retained active owner before target operation in the same transaction', async () => {
        const write = vi.fn(async () => true);
        await expect(withRetainedRecoveryOwner(id, [target], write)).resolves.toBe(true);
        expect(mock.update).toHaveBeenCalledWith({
            _id: id, roles: 'super_admin', status: 'active', isDeleted: { $ne: true },
            deniedPermissions: { $nin: ['users.read', 'users.manage', 'roles.manage'] },
        }, { $inc: { adminAccessRevision: 1 } }, { session, timestamps: false });
        expect(write).toHaveBeenCalledWith(session);
        expect(mock.end).toHaveBeenCalledOnce();
    });
    it('never attempts a self-targeting owner write or accepts a revoked recovery actor', async () => {
        const write = vi.fn(async () => true);
        await expect(withRetainedRecoveryOwner(id, [id], write)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        expect(mock.start).not.toHaveBeenCalled();
        mock.exec.mockResolvedValueOnce({ matchedCount: 0 });
        await expect(withRetainedRecoveryOwner(id, [target], write)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        expect(write).not.toHaveBeenCalled();
        expect(mock.end).toHaveBeenCalledOnce();
    });
    it('rechecks the retained owner on a transaction retry and cannot perform a second write after revocation', async () => {
        const write = vi.fn(async () => true);
        mock.transaction.mockImplementationOnce(async (fn: () => Promise<unknown>) => {
            await fn();
            mock.exec.mockResolvedValueOnce({ matchedCount: 0 });
            return fn();
        });
        await expect(withRetainedRecoveryOwner(id, [target], write)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        expect(write).toHaveBeenCalledOnce();
        expect(mock.update).toHaveBeenCalledTimes(2);
    });
    it('fails closed when transactions are unsupported rather than executing outside a transaction', async () => {
        mock.transaction.mockRejectedValueOnce({ code: 20 });
        const write = vi.fn();
        await expect(withRetainedRecoveryOwner(id, [target], write)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(write).not.toHaveBeenCalled();
        expect(mock.end).toHaveBeenCalledOnce();
    });
});
