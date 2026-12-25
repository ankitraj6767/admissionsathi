import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ update: vi.fn(), exists: vi.fn(), deletion: vi.fn(), exec: vi.fn(), lean: vi.fn(), connect: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mocks.connect }));
vi.mock('@/db/models/system.model', () => ({ SavedItem: { updateOne: mocks.update, exists: mocks.exists, findOneAndDelete: mocks.deletion } }));
import { ensureSavedItem, takeOwnedSavedItem } from '@/db/repositories/system.repository';

const user = '507f1f77bcf86cd799439011', entityId = '507f1f77bcf86cd799439012';
const input = { user, entityId, entityType: 'college', entityName: 'College', entitySlug: 'college', note: 'Private initial note' };
beforeEach(() => {
    vi.resetAllMocks();
    mocks.update.mockReturnValue({ exec: mocks.exec });
    mocks.deletion.mockReturnValue({ lean: mocks.lean });
    mocks.lean.mockReturnValue({ exec: mocks.exec });
});
describe('atomic saved row transitions', () => {
    it('uses exact owner/type/id insert-only update and never mutates prior notes/timestamp on repeated save', async () => {
        mocks.exec.mockResolvedValueOnce({ acknowledged: true, upsertedCount: 1, matchedCount: 0 }).mockResolvedValueOnce({ acknowledged: true, upsertedCount: 0, matchedCount: 1 });
        expect(await ensureSavedItem(input)).toEqual({ inserted: true });
        expect(await ensureSavedItem({ ...input, note: 'Different note' })).toEqual({ inserted: false });
        expect(mocks.update.mock.calls[0][0]).toEqual({ user, entityType: 'college', entityId });
        const [_, update, options] = mocks.update.mock.calls[1];
        expect(update).toHaveProperty('$setOnInsert');
        expect(update).not.toHaveProperty('$set');
        expect(options).toMatchObject({ upsert: true, runValidators: true, timestamps: false });
    });
    it('duplicate first-write race is idempotent only if exact owner row exists', async () => {
        mocks.exec.mockRejectedValueOnce({ code: 11000 });
        mocks.exists.mockResolvedValueOnce({ _id: 'winner' });
        expect(await ensureSavedItem(input)).toEqual({ inserted: false });
        expect(mocks.exists).toHaveBeenCalledWith({ user, entityType: 'college', entityId });
        expect(mocks.update).toHaveBeenCalledTimes(1);
    });
    it('atomic delete filters owner and actual saved-row ID, returns projected entity metadata only', async () => {
        const rowId = '507f1f77bcf86cd799439013';
        mocks.exec.mockResolvedValueOnce(null).mockResolvedValueOnce({ entityType: 'college', entityId });
        expect(await takeOwnedSavedItem(user, rowId)).toBeNull();
        expect(await takeOwnedSavedItem(user, rowId)).toEqual({ entityType: 'college', entityId });
        expect(mocks.deletion).toHaveBeenCalledWith({ _id: rowId, user }, { projection: { _id: 0, entityType: 1, entityId: 1 } });
    });
});
