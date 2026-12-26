import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';
import { isClosedAccountTombstone } from '@/lib/auth/closed-account';

const mock = vi.hoisted(() => ({
    account: vi.fn(), current: vi.fn(), find: vi.fn(), aggregate: vi.fn(), connect: vi.fn(),
}));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/user.model', () => ({ User: { findOne: mock.account, exists: mock.current } }));
vi.mock('@/db/models/system.model', () => ({
    SavedItem: { find: mock.find }, Comparison: { find: mock.find }, LoanCalculation: { find: mock.find }, Notification: { find: mock.find },
}));
vi.mock('@/db/models/lead.model', () => ({ Lead: { find: mock.find } }));
vi.mock('@/db/models/counselling.model', () => ({ CounsellingBooking: { find: mock.find } }));
vi.mock('@/db/models/predictor.model', () => ({ PredictionSession: { aggregate: mock.aggregate } }));
vi.mock('@/db/models/content.model', () => ({ Review: { find: mock.find } }));
import { readOwnerAccountExport } from '@/db/repositories/account-export.repository';

const id = '507f1f77bcf86cd799439011';
const owner = new Types.ObjectId(id);
const initial = { _id: owner, status: 'active', isDeleted: false, email: 'student@example.test', credentialVersion: 3 };
const closed = { ...initial, selfClosedAt: new Date() };
const legacy = { ...initial, email: `DELETED-${id.toUpperCase()}@deleted.invalid` };
const filter = { _id: owner, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter() };

function accountRead(row: typeof initial | typeof closed) {
    mock.account.mockImplementation((query) => {
        expect(query).toEqual(filter);
        // Model exact closure predicate in the mocked data boundary; the
        // actual Mongo expression is asserted above, not inferred from status.
        return { maxTimeMS: () => ({ lean: () => ({ exec: async () => isClosedAccountTombstone(row) ? null : row }) }) };
    });
}
function finalRead(row: typeof initial | typeof closed) {
    mock.current.mockImplementation((query) => {
        expect(query).toEqual({ ...filter, email: initial.email, credentialVersion: initial.credentialVersion });
        return { maxTimeMS: () => ({ exec: async () => isClosedAccountTombstone(row) ? null : { _id: owner } }) };
    });
}
beforeEach(() => {
    vi.resetAllMocks();
    const q = { select: () => q, sort: () => q, limit: () => q, maxTimeMS: () => q, lean: () => q, exec: async () => [] };
    mock.find.mockReturnValue(q);
    mock.aggregate.mockReturnValue({ option: () => ({ exec: async () => [] }) });
});

describe('account export self-closure defense', () => {
    it.each([closed, legacy])('refuses an active-looking restored closure record before reading any private sections', async row => {
        accountRead(row);
        await expect(readOwnerAccountExport(id)).rejects.toThrow('Account unavailable for export.');
        expect(mock.find).not.toHaveBeenCalled();
        expect(mock.aggregate).not.toHaveBeenCalled();
        expect(mock.current).not.toHaveBeenCalled();
    });

    it.each([closed, legacy])('fails closed if an account becomes a tombstone during export', async row => {
        accountRead(initial);
        finalRead(row);
        await expect(readOwnerAccountExport(id)).rejects.toThrow('Account changed during export');
        expect(mock.find).toHaveBeenCalledTimes(7);
        expect(mock.current).toHaveBeenCalledOnce();
    });

    it('keeps an ordinary active owner and existing version check/projection boundaries', async () => {
        accountRead(initial);
        finalRead(initial);
        const result = await readOwnerAccountExport(id);
        const projection = mock.account.mock.calls[0][1];
        for (const field of ['passwordHash', 'passwordReset', 'emailVerification', 'selfClosedAt']) {
            expect(projection).not.toHaveProperty(field);
        }
        expect(result.account).toMatchObject({ email: initial.email, credentialVersion: 3 });
        expect(Object.keys(result.sections)).toHaveLength(8);
        expect(mock.find.mock.calls.every(([query]) => String(query.user) === id)).toBe(true);
        expect(mock.find.mock.calls.some(([,projection]) => projection === 'collegeSlugs title shareExpiresAt shareRevokedAt createdAt updatedAt -_id')).toBe(true);
        expect(mock.find.mock.calls.every(([,projection]) => typeof projection === 'string' && projection.endsWith(' -_id'))).toBe(true);
        expect(JSON.stringify(mock.find.mock.calls)).not.toContain('guestRevocationHash');
    });
});
