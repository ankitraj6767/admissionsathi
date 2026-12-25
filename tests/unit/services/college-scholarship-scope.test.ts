import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import { listScholarshipsForCollege } from '@/services/finance.service';

const mocks = vi.hoisted(() => ({ state: vi.fn(), general: vi.fn() }));
vi.mock('@/db/repositories/finance.repository', () => ({
    listScholarshipsForState: mocks.state,
    listPublishedScholarships: mocks.general,
}));
const stateId = '0123456789abcdef01234567';
beforeEach(() => { mocks.state.mockReset().mockResolvedValue([]); mocks.general.mockReset().mockResolvedValue([]); });
describe('college scholarship catalogue scope', () => {
    it('preserves a healthy empty state scope and does not broaden to unrelated state rows', async () => {
        mocks.general.mockResolvedValue([{ name: 'Other state example' }]);
        expect(await listScholarshipsForCollege(stateId)).toEqual({ status: 'ready', scope: 'state', items: [] });
        expect(mocks.state).toHaveBeenCalledWith(stateId, 8);
        expect(mocks.general).not.toHaveBeenCalled();
    });
    it('labels a missing or malformed college state as general rather than asserting state eligibility', async () => {
        mocks.general.mockResolvedValue([{ name: 'General example' }]);
        expect(await listScholarshipsForCollege()).toEqual({ status: 'ready', scope: 'general', items: [{ name: 'General example' }] });
        expect(await listScholarshipsForCollege('invalid')).toMatchObject({ status: 'ready', scope: 'general' });
        expect(mocks.state).not.toHaveBeenCalled();
    });
    it('distinguishes handled database read failure from an empty state and preserves static build safety', async () => {
        mocks.state.mockImplementation(async () => { markReadFailure(); return []; });
        expect(await listScholarshipsForCollege(stateId)).toEqual({ status: 'unavailable', scope: 'state', items: [] });
        expect(mocks.general).not.toHaveBeenCalled();
        mocks.state.mockRejectedValue(new Error('Unexpected read error'));
        await expect(listScholarshipsForCollege(stateId)).rejects.toThrow('Unexpected read error');
    });
});
