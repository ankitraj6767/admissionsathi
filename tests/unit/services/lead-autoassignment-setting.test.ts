import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
const mocks = vi.hoisted(() => ({ rows: vi.fn(), warn: vi.fn(), public: vi.fn() }));
vi.mock('@/db/repositories/settings.repository', () => ({
    listLeadAutoAssignmentSettingRows: mocks.rows, getPublicSettings: mocks.public,
    listEditableSettings: vi.fn(), upsertSetting: vi.fn(),
}));
vi.mock('@/lib/logger', () => ({ logger: { warn: mocks.warn, error: vi.fn() } }));
import { readLeadAutoAssignmentEnabled } from '@/services/settings.service';
const valid = { key: 'features.leadAutoAssign', value: true, valueType: 'boolean', isPublic: false, isSecret: false };
beforeEach(() => { vi.resetAllMocks(); });
describe('private operational autoassignment setting', () => {
    it('uses default only after healthy genuine absence; resolves exact true and false on successive uncached reads', async () => {
        mocks.rows.mockResolvedValueOnce([]).mockResolvedValueOnce([valid]).mockResolvedValueOnce([{ ...valid, value: false }]);
        await expect(readLeadAutoAssignmentEnabled()).resolves.toBe(true);
        await expect(readLeadAutoAssignmentEnabled()).resolves.toBe(true);
        await expect(readLeadAutoAssignmentEnabled()).resolves.toBe(false);
        expect(mocks.rows).toHaveBeenCalledTimes(3);
        expect(mocks.public).not.toHaveBeenCalled();
    });
    it('fails closed for each ambiguous or malformed row', async () => {
        const malformed = [
            { ...valid, value: 'true' }, { ...valid, value: [true] }, { ...valid, value: 1 },
            { ...valid, value: null }, { ...valid, value: undefined }, { ...valid, valueType: 'string' },
            { ...valid, isSecret: true }, { ...valid, isPublic: true },
            { ...valid, isPublic: [false] }, { ...valid, key: ['features.leadAutoAssign'] },
        ];
        for (const row of malformed) {
            mocks.rows.mockResolvedValueOnce([row]);
            await expect(readLeadAutoAssignmentEnabled()).resolves.toBe(false);
        }
        mocks.rows.mockResolvedValueOnce([valid, valid]);
        await expect(readLeadAutoAssignmentEnabled()).resolves.toBe(false);
    });
    it('fails closed on either thrown or safely handled read errors without leaking errors', async () => {
        mocks.rows.mockRejectedValueOnce(new Error('PRIVATE_DB_ERROR')).mockImplementationOnce(async () => { markReadFailure(); return []; });
        await expect(readLeadAutoAssignmentEnabled()).resolves.toBe(false);
        await expect(readLeadAutoAssignmentEnabled()).resolves.toBe(false);
        expect(mocks.warn.mock.calls).toEqual([['lead.auto_assignment_setting_unavailable'], ['lead.auto_assignment_setting_unavailable']]);
    });
});
