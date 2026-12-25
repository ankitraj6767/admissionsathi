import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { buildResourceSchema, bulkUpdateStatus, createResourceDoc, updateResourceDoc } from '@/services/admin/crud.service';
import { resolvePermissions } from '@/lib/auth/rbac';

const mocks = vi.hoisted(() => ({ create: vi.fn(), read: vi.fn(), batch: vi.fn(), update: vi.fn(), bulk: vi.fn() }));
vi.mock('@/db/repositories/admin.repository', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    createAdminDoc: mocks.create, findAdminDocById: mocks.read, findAdminMutationDocs: mocks.batch,
    setAdminDocValues: mocks.update, bulkSetAdminDocValues: mocks.bulk,
}));
const id = '6a647bb04a9a6303e5d22078';
const actor = { id, name: 'Admin', email: 'admin@example.invalid', roles: ['super_admin'], permissions: resolvePermissions(['super_admin']) };
const resource = ADMIN_RESOURCES.redirects;
const valid = { source: '^/old/([^/]+)$', destination: '/new/$1', isRegex: true, statusCode: '301', status: 'active' };
const unsafe = { ...valid, source: '^/old/(a+)+$' };
const previous = { ...unsafe, _id: id, status: 'inactive', updatedAt: new Date('2026-01-01T00:00:00Z') };

describe('admin redirect grammar enforcement', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mocks.create.mockResolvedValue({ _id: id, source: valid.source });
        mocks.read.mockResolvedValue(previous);
        mocks.batch.mockResolvedValue([previous]);
        mocks.update.mockResolvedValue(true);
        mocks.bulk.mockResolvedValue(1);
    });

    it('marks invalid active regex source at schema boundary yet allows disabling', () => {
        const schema = buildResourceSchema(resource);
        const parsed = schema.safeParse(unsafe);
        expect(parsed.success).toBe(false);
        if (!parsed.success) expect(parsed.error.issues).toEqual(expect.arrayContaining([expect.objectContaining({ path: ['source'] })]));
        expect(schema.safeParse(valid).success).toBe(true);
        expect(schema.safeParse({ ...unsafe, status: 'inactive' }).success).toBe(true);
        expect(schema.safeParse({ ...valid, isRegex: false, source: '/old' }).success).toBe(true);
    });

    it('blocks unsafe direct create and individual activation before writing, accepts safe rule', async () => {
        await expect(createResourceDoc(resource, unsafe, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        await expect(updateResourceDoc(resource, id, { status: 'active' }, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.update).not.toHaveBeenCalled();
        await expect(createResourceDoc(resource, valid, actor)).resolves.toMatchObject({ id });
        await expect(updateResourceDoc(resource, id, { source: valid.source, status: 'active' }, actor)).resolves.toMatchObject({ id });
        expect(mocks.update).toHaveBeenCalledWith(expect.anything(), id, expect.objectContaining({ source: valid.source, status: 'active' }), expect.objectContaining({
            guard: expect.objectContaining({ source: previous.source, destination: previous.destination, isRegex: true, status: 'inactive' }),
        }));
    });

    it('preflights and fences bulk activation; allows bulk deactivation of unsafe legacy rows', async () => {
        await expect(bulkUpdateStatus(resource, [id], 'active', actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(mocks.bulk).not.toHaveBeenCalled();
        expect(mocks.batch).toHaveBeenCalledWith(expect.anything(), [id], ['source', 'destination', 'isRegex']);
        await expect(bulkUpdateStatus(resource, [id], 'archived', actor)).resolves.toBe(1);
        expect(mocks.bulk).toHaveBeenCalledWith(expect.anything(), [id], expect.objectContaining({ status: 'archived' }), expect.objectContaining({
            $or: [expect.objectContaining({ source: unsafe.source, destination: unsafe.destination, isRegex: true })],
        }));
        mocks.batch.mockResolvedValueOnce([{ ...previous, source: valid.source }]);
        await expect(bulkUpdateStatus(resource, [id], 'active', actor)).resolves.toBe(1);
    });
});
