import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ read: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), batch: vi.fn() }));
vi.mock('@/db/repositories/admin.repository', async (load) => ({
    ...(await load<Record<string, unknown>>()), findAdminDocById: mocks.read, createAdminDoc: mocks.create, setAdminDocValues: mocks.update, deleteAdminDoc: mocks.remove, bulkSetAdminDocValues: mocks.batch,
}));
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { createResourceDoc, updateResourceDoc, deleteResourceDoc, restoreResourceDoc, bulkUpdateStatus } from '@/services/admin/crud.service';
const id = '507f1f77bcf86cd799439011';
const moderator = { id, name: 'Moderator', email: 'moderator@example.invalid', roles: ['content_manager'], permissions: ['review.moderate'] };
describe('generic Review write bypass closed at service boundary', () => {
    it('refuses all generic mutation paths, even an authorized moderator', async () => {
        const resource = ADMIN_RESOURCES.reviews;
        for (const operation of [
            () => createResourceDoc(resource, { title: 'Forged review', moderationStatus: 'approved' }, moderator),
            () => updateResourceDoc(resource, id, { title: 'Rewritten review', 'ratings.overall': 5, isAnonymous: false, moderationStatus: 'approved' }, moderator),
            () => updateResourceDoc(resource, id, { moderationStatus: 'hidden' }, moderator),
            () => deleteResourceDoc(resource, id, moderator),
            () => restoreResourceDoc(resource, id, moderator),
            () => bulkUpdateStatus(resource, [id], 'approved', moderator),
        ]) await expect(operation()).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(mocks.read).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.update).not.toHaveBeenCalled();
        expect(mocks.remove).not.toHaveBeenCalled();
        expect(mocks.batch).not.toHaveBeenCalled();
    });
});
