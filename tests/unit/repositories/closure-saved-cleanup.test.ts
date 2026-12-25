import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
const mock = vi.hoisted(() => ({
    userFind: vi.fn(), userExists: vi.fn(), userUpdate: vi.fn(), savedFind: vi.fn(), savedExists: vi.fn(), select: vi.fn(),
    sort: vi.fn(), limit: vi.fn(), max: vi.fn(), lean: vi.fn(), exec: vi.fn(), connect: vi.fn(),
}));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/user.model', () => ({ User: { find: mock.userFind, exists: mock.userExists, updateOne: mock.userUpdate } }));
vi.mock('@/db/models/system.model', () => ({ SavedItem: { find: mock.savedFind, exists: mock.savedExists } }));
import { closureSavedItemsRemain, currentClosureCleanup, exactClosureCleanupFilter, finishClosureSavedCleanup, listClosureSavedBatch, listPendingClosureCleanup, pendingClosureCleanupFilter } from '@/db/repositories/closure-saved-cleanup.repository';

const id = '507f1f77bcf86cd799439011', closedAt = new Date('2030-01-01T00:00:00Z');
const ticket = { ownerId: id, closedAt };
beforeEach(() => {
    vi.resetAllMocks();
    mock.userFind.mockReturnValue({ select: mock.select });
    mock.select.mockReturnValue({ sort: mock.sort });
    mock.savedFind.mockReturnValue({ sort: mock.sort });
    mock.sort.mockReturnValue({ limit: mock.limit });
    mock.limit.mockReturnValue({ maxTimeMS: mock.max });
    mock.max.mockReturnValue({ lean: mock.lean, exec: mock.exec });
    mock.lean.mockReturnValue({ exec: mock.exec });
    mock.userExists.mockReturnValue({ maxTimeMS: mock.max });
    mock.savedExists.mockReturnValue({ maxTimeMS: mock.max });
    mock.userUpdate.mockReturnValue({ maxTimeMS: mock.max });
});

describe('durable exact self-closure saved cleanup repository', () => {
    it('scans only newly marked exact closure identities, never legacy or normal archived users', async () => {
        mock.exec.mockResolvedValue([{ _id: new Types.ObjectId(id), selfClosedAt: closedAt, selfClosureSavedCleanupAt: closedAt },
            { _id: new Types.ObjectId(), selfClosedAt: closedAt }]);
        expect(await listPendingClosureCleanup()).toEqual([ticket]);
        expect(mock.userFind).toHaveBeenCalledExactlyOnceWith({
            status: 'suspended', isDeleted: true, roles: { $size: 0 },
            selfClosedAt: { $type: 'date' }, selfClosureSavedCleanupAt: { $type: 'date' },
            $expr: { $and: [
                { $eq: ['$selfClosedAt', '$selfClosureSavedCleanupAt'] },
                { $eq: ['$deletedAt', '$selfClosedAt'] },
                { $eq: [{ $toLower: { $convert: { input: '$email', to: 'string', onError: '', onNull: '' } } },
                    { $concat: ['deleted-', { $toLower: { $toString: '$_id' } }, '@deleted.invalid'] }] },
            ] },
        });
        expect(mock.select).toHaveBeenCalledWith('_id selfClosedAt +selfClosureSavedCleanupAt');
        expect(mock.limit).toHaveBeenCalledWith(3);
        expect(mock.max).toHaveBeenCalledWith(3000);
    });

    it('checks and completes only exact marker, owner and tombstone CAS with no history delete', async () => {
        const expected = { ...pendingClosureCleanupFilter(), _id: new Types.ObjectId(id), selfClosedAt: closedAt, selfClosureSavedCleanupAt: closedAt, deletedAt: closedAt };
        expect(exactClosureCleanupFilter(ticket)).toEqual(expected);
        mock.exec.mockResolvedValueOnce({ _id: new Types.ObjectId(id) }).mockResolvedValueOnce({ matchedCount: 0 });
        expect(await currentClosureCleanup(ticket)).toBe(true);
        expect(await finishClosureSavedCleanup(ticket)).toBe(false);
        expect(mock.userExists).toHaveBeenCalledWith(expected);
        expect(mock.userUpdate).toHaveBeenCalledWith(expected, { $unset: { selfClosureSavedCleanupAt: 1 } }, { timestamps: false });
    });

    it('bounded saved row probe includes only owner and id, no notes or history', async () => {
        mock.exec.mockResolvedValueOnce([{ _id: new Types.ObjectId(id) }]).mockResolvedValueOnce(null);
        expect(await listClosureSavedBatch(ticket)).toEqual([id]);
        expect(mock.savedFind).toHaveBeenCalledWith({ user: id }, { _id: 1 });
        expect(mock.limit).toHaveBeenCalledWith(40);
        expect(await closureSavedItemsRemain(ticket)).toBe(false);
        expect(mock.savedExists).toHaveBeenCalledWith({ user: id });
    });
});
