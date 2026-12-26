import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ ensure: vi.fn(), find: vi.fn(), remove: vi.fn(), take: vi.fn(), list: vi.fn(), purge: vi.fn(), count: vi.fn(), canonical: vi.fn(), page: vi.fn(), metric: vi.fn(), warn: vi.fn() }));
vi.mock('@/db/repositories/system.repository', () => ({ ensureSavedItem: mock.ensure, findSavedItem: mock.find, deleteSavedItemByEntity: mock.remove,
    takeOwnedSavedItem: mock.take, listSavedItemsForUser: mock.list, deleteAllSavedItemsForUser: mock.purge, countSavedItemsForUser: mock.count }));
vi.mock('@/db/repositories/owner-saved-page.repository', () => ({ readOwnerSavedPage: mock.page }));
vi.mock('@/db/repositories/saved-catalogue.repository', () => ({ resolveSavedCatalogue: mock.canonical }));
vi.mock('@/db/repositories/college.repository', () => ({ adjustCollegeSavedCount: mock.metric }));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: (value: unknown) => value }));
vi.mock('@/lib/logger', () => ({ logger: { warn: mock.warn } }));
import { listSavedItems, listSavedItemsPage, removeSavedItem, toggleSavedItem } from '@/services/saved.service';
import { savedEntityKey } from '@/lib/saved-catalogue';
const userId = '507f1f77bcf86cd799439011', entityId = '507f1f77bcf86cd799439012', rowId = '507f1f77bcf86cd799439013';
const canonical = { entityType: 'college', entityId, slug: 'canonical-college', name: 'Canonical College', href: '/colleges/canonical-college' };
const input = { userId, entityType: 'college', entityId, entitySlug: 'canonical-college', entityName: 'FORGED', desiredSaved: true };
beforeEach(() => {
    vi.resetAllMocks();
    mock.canonical.mockResolvedValue(new Map([[savedEntityKey('college', entityId), canonical]]));
    mock.ensure.mockResolvedValue({ inserted: true });
    mock.metric.mockResolvedValue(undefined);
    mock.find.mockResolvedValue(null);
    mock.remove.mockResolvedValue(true);
});
describe('public saved owner desired-state', () => {
    it('re-resolves canonical name and slug, increments only actual inserted row and never overwrites existing note on a repeat', async () => {
        mock.ensure.mockResolvedValueOnce({ inserted: true }).mockResolvedValueOnce({ inserted: false });
        const results = await Promise.all([toggleSavedItem({ ...input, note: 'private draft' }), toggleSavedItem(input)]);
        expect(results.sort((a,b)=>Number(b.changed)-Number(a.changed))).toEqual([{ saved: true, changed: true }, { saved: true, changed: false }]);
        expect(mock.ensure.mock.calls[0][0]).toMatchObject({ user: userId, entityId, entityName: canonical.name, entitySlug: canonical.slug });
        expect(JSON.stringify(mock.ensure.mock.calls)).not.toContain('FORGED');
        expect(mock.metric).toHaveBeenCalledTimes(1);
        expect(mock.metric).toHaveBeenCalledWith(entityId, 1);
    });
    it('rejects draft/foreign or mismatched canonical slug with no write, but allows exact-owned stale removal', async () => {
        await expect(toggleSavedItem({ ...input, entitySlug: '../admin' })).rejects.toThrow('unavailable');
        await expect(toggleSavedItem({ ...input, entitySlug: 'different-college' })).rejects.toThrow('unavailable');
        mock.canonical.mockResolvedValue(new Map());
        await expect(toggleSavedItem(input)).rejects.toThrow('unavailable');
        expect(mock.ensure).not.toHaveBeenCalled();
        mock.remove.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
        expect(await toggleSavedItem({ ...input, entitySlug: 'old-name', desiredSaved: false })).toEqual({ saved: false, changed: true });
        expect(await toggleSavedItem({ ...input, entitySlug: 'old-name', desiredSaved: false })).toEqual({ saved: false, changed: false });
        expect(mock.metric).toHaveBeenCalledTimes(1);
        expect(mock.metric).toHaveBeenCalledWith(entityId, -1);
        expect(mock.remove).toHaveBeenCalledWith(userId, 'college', entityId);
    });
    it('does not claim or decrement for a foreign/missing saved row ID, only successful owner-scoped deletion', async () => {
        mock.take.mockResolvedValueOnce(null).mockResolvedValueOnce({ entityType: 'college', entityId });
        expect(await removeSavedItem(userId, rowId)).toBe(false);
        expect(mock.metric).not.toHaveBeenCalled();
        expect(await removeSavedItem(userId, rowId)).toBe(true);
        expect(mock.take).toHaveBeenCalledWith(userId, rowId);
        expect(mock.metric).toHaveBeenCalledExactlyOnceWith(entityId, -1);
        expect(await removeSavedItem(userId, '../admin')).toBe(false);
        expect(mock.take).toHaveBeenCalledTimes(2);
    });
    it('retains historical owner records as no-link labels and never returns raw stored slug/note, uses canonical current names', async () => {
        mock.list.mockResolvedValue([{ _id: rowId, entityType: 'college', entityId, entityName: 'FORGED', entitySlug: '../../dashboard', note: 'PRIVATE_NOTE', createdAt: new Date() }]);
        expect(await listSavedItems(userId)).toMatchObject([{ entityName: canonical.name, href: canonical.href, availability: 'available' }]);
        expect(mock.list).toHaveBeenCalledWith(userId, {});
        mock.canonical.mockResolvedValue(new Map());
        const stale = await listSavedItems(userId);
        expect(stale).toMatchObject([{ entityName: 'FORGED', entitySlug: '', href: '', availability: 'unavailable' }]);
        expect(JSON.stringify(stale)).not.toContain('PRIVATE_NOTE');
        expect(JSON.stringify(stale)).not.toContain('../../dashboard');
        mock.canonical.mockRejectedValue(new Error('PRIVATE_ERROR'));
        expect(await listSavedItems(userId)).toMatchObject([{ href: '', availability: 'unconfirmed' }]);
        expect(JSON.stringify(mock.warn.mock.calls)).not.toContain('PRIVATE_ERROR');
    });
    it('groups a bounded owner page through the same canonical projection without a total or private fields', async () => {
        const rows = [{ _id: rowId, entityType: 'college', entityId, entityName: 'Stored', note: 'PRIVATE_NOTE', entitySlug: '../private', createdAt: new Date() },
            { _id: '507f1f77bcf86cd799439015', entityType: 'exam', entityId: '507f1f77bcf86cd799439016', entityName: 'Stored exam', createdAt: new Date() }];
        mock.page.mockResolvedValue({ items: rows, hasNext: true });
        const page = await listSavedItemsPage(userId, 5);
        expect(mock.page).toHaveBeenCalledWith(userId, 5);
        expect(page).toMatchObject({ grouped: { college: [{ href: canonical.href, availability: 'available' }], exam: [{ entityName: 'Stored exam', href: '', availability: 'unavailable' }] }, hasNext: true });
        expect(page).not.toHaveProperty('total');
        expect(JSON.stringify(page)).not.toContain('PRIVATE_NOTE');
        expect(JSON.stringify(page)).not.toContain('../private');
        mock.canonical.mockRejectedValueOnce(new Error('private DB error'));
        expect(await listSavedItemsPage(userId, 5)).toMatchObject({ grouped: { college: [{ href: '', availability: 'unconfirmed' }] }, hasNext: true });
        mock.page.mockRejectedValueOnce(new Error('DB unavailable'));
        await expect(listSavedItemsPage(userId, 5)).rejects.toThrow('DB unavailable');
    });

});
