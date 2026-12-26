import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({
    connect: vi.fn(), find: vi.fn(), select: vi.fn(), sort: vi.fn(), skip: vi.fn(), limit: vi.fn(), time: vi.fn(), lean: vi.fn(), exec: vi.fn(),
}));
vi.mock('@/db/connect', () => ({ connectToDatabase: m.connect }));
vi.mock('@/db/models/system.model', () => ({ SavedItem: { find: m.find } }));
import { readOwnerSavedPage } from '@/db/repositories/owner-saved-page.repository';
import { SAVED_PAGE_SIZE, SAVED_MAX_PAGE } from '@/lib/saved-pagination';

const owner = '507f1f77bcf86cd799439011';
beforeEach(() => {
    vi.resetAllMocks();
    m.find.mockReturnValue({ select: m.select });
    m.select.mockReturnValue({ sort: m.sort });
    m.sort.mockReturnValue({ skip: m.skip });
    m.skip.mockReturnValue({ limit: m.limit });
    m.limit.mockReturnValue({ maxTimeMS: m.time });
    m.time.mockReturnValue({ lean: m.lean });
    m.lean.mockReturnValue({ exec: m.exec });
});
describe('owner saved page read', () => {
    it('uses exact owner, stable ordering, bounded lookahead and positive display fields only', async () => {
        const rows = Array.from({ length: SAVED_PAGE_SIZE + 1 }, (_, index) => ({ _id: String(index) }));
        m.exec.mockResolvedValue(rows);
        expect(await readOwnerSavedPage(owner, 3)).toEqual({ items: rows.slice(0, SAVED_PAGE_SIZE), hasNext: true });
        expect(m.find).toHaveBeenCalledExactlyOnceWith({ user: owner });
        expect(m.select).toHaveBeenCalledExactlyOnceWith('_id entityId entityType entityName createdAt');
        expect(m.sort).toHaveBeenCalledExactlyOnceWith({ createdAt: -1, _id: -1 });
        expect(m.skip).toHaveBeenCalledExactlyOnceWith(2 * SAVED_PAGE_SIZE);
        expect(m.limit).toHaveBeenCalledExactlyOnceWith(SAVED_PAGE_SIZE + 1);
        expect(m.time).toHaveBeenCalledExactlyOnceWith(8000);
    });
    it('rejects malformed ownership or page without even connecting', async () => {
        await expect(readOwnerSavedPage('not-owner', 1)).rejects.toThrow('Invalid saved page scope');
        for (const page of [0, 1.5, NaN, SAVED_MAX_PAGE + 1]) {
            await expect(readOwnerSavedPage(owner, page)).rejects.toThrow('Invalid saved page scope');
        }
        expect(m.connect).not.toHaveBeenCalled();
        expect(m.find).not.toHaveBeenCalled();
    });
    it('does not turn failed read into a healthy empty page', async () => {
        m.exec.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error('unavailable'));
        expect(await readOwnerSavedPage(owner, SAVED_MAX_PAGE)).toEqual({ items: [], hasNext: false });
        expect(m.skip).toHaveBeenCalledWith((SAVED_MAX_PAGE - 1) * SAVED_PAGE_SIZE);
        await expect(readOwnerSavedPage(owner, 1)).rejects.toThrow('unavailable');
    });
});
