import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ require: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermission: mocks.require }));
vi.mock('@/services/admin/crud.service', () => ({ getResourceDoc: mocks.get }));
vi.mock('@/services/admin/publication-preflight.service', () => ({
    boundedPublicationPayload: (_resource: unknown, payload: unknown) => payload,
    reviewPublication: () => ({ mode: 'unsaved' }),
}));
import { previewPublicationAction } from '@/actions/admin/publication-preflight.actions';
import { AuthorizationError } from '@/lib/auth/rbac';

const id = '507f1f77bcf86cd799439011';
const actor = { roles: ['super_admin'], permissions: ['college.read', 'college.update'] };
describe('publication preview authorization', () => {
    it('checks both permissions before retrieving exactly one selected record', async () => {
        mocks.require.mockResolvedValue(actor);
        mocks.get.mockResolvedValue({ _id: id });
        expect(await previewPublicationAction('colleges', id, { name: 'Campus' })).toMatchObject({ ok: true });
        expect(mocks.require.mock.calls).toEqual([['college.read'], ['college.update']]);
        expect(mocks.get).toHaveBeenCalledWith(expect.objectContaining({ key: 'colleges' }), id);
    });
    it('does not read a record with missing update permission', async () => {
        mocks.require.mockResolvedValueOnce(actor).mockRejectedValueOnce(new AuthorizationError('Missing permission'));
        expect(await previewPublicationAction('colleges', id, {})).toMatchObject({ ok: false });
        expect(mocks.get).not.toHaveBeenCalled();
    });
    it('rejects unsupported resources or invalid IDs before reading', async () => {
        expect(await previewPublicationAction('users', id, {})).toMatchObject({ ok: false });
        expect(await previewPublicationAction('colleges', '../admin', {})).toMatchObject({ ok: false });
        expect(mocks.require).not.toHaveBeenCalled();
        expect(mocks.get).not.toHaveBeenCalled();
    });
});
