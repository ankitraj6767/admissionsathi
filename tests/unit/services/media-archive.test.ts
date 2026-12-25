import { beforeEach, describe, expect, it, vi } from 'vitest';
import { removeAsset, registerUploadedAsset, updateAssetMetadata } from '@/services/media.service';
const mock = vi.hoisted(() => ({ find: vi.fn(), soft: vi.fn(), create: vi.fn(), update: vi.fn(), destroy: vi.fn() }));
vi.mock('@/db/repositories/site.repository', () => ({
    findMediaAsset: mock.find, softDeleteMediaAsset: mock.soft, createMediaAsset: mock.create,
    updateMediaAsset: mock.update, mediaFolders: vi.fn(), paginateMedia: vi.fn(),
}));
vi.mock('@/lib/storage', () => ({ deleteFile: mock.destroy }));
const asset = { originalName: 'logo.png', provider: 'cloudinary', providerPublicId: 'asset', usageCount: 0, usedIn: [] };
beforeEach(() => { mock.find.mockResolvedValue(asset); mock.soft.mockResolvedValue(true); mock.update.mockResolvedValue(true); });
describe('media archive without broken public references', () => {
    it('only archives metadata and never destroys the remote object', async () => {
        expect(await removeAsset('id','actor')).toEqual({ ok: true, originalName: 'logo.png' });
        expect(mock.soft).toHaveBeenCalledWith('id','actor');
        expect(mock.destroy).not.toHaveBeenCalled();
    });
    it('blocks known references including ref rows when counter is stale', async () => {
        mock.find.mockResolvedValue({ ...asset, usedIn: [{ model: 'College', documentId: 'id' }] });
        expect(await removeAsset('id')).toMatchObject({ ok: false, code: 'IN_USE', usageCount: 1 });
        expect(mock.soft).not.toHaveBeenCalled();
    });
    it('does not claim success when archive predicate lost a race', async () => {
        mock.soft.mockResolvedValueOnce(false);
        expect(await removeAsset('id')).toMatchObject({ ok: false, code: 'IN_USE' });
        expect(mock.destroy).not.toHaveBeenCalled();
    });
    it('rejects unsafe provider URL/folder and missing metadata update', async () => {
        await expect(registerUploadedAsset({ fileName: 'a.png', originalName: 'a.png', url: 'javascript:alert(1)', provider: 'local', mimeType: 'image/png', kind: 'image', sizeBytes: 1 })).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(mock.create).not.toHaveBeenCalled();
        mock.update.mockResolvedValueOnce(false);
        await expect(updateAssetMetadata('id',{folder:'/safe'})).rejects.toMatchObject({ code:'NOT_FOUND' });
    });
});
