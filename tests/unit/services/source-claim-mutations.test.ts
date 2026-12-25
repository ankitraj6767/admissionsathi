import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { buildResourceSchema, createResourceDoc, updateResourceDoc, bulkUpdateStatus } from '@/services/admin/crud.service';
import { resolvePermissions } from '@/lib/auth/rbac';

const mock = vi.hoisted(() => ({ create: vi.fn(), read: vi.fn(), batch: vi.fn(), update: vi.fn(), bulk: vi.fn(), ref: vi.fn() }));
vi.mock('@/db/repositories/admin.repository', async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    createAdminDoc: mock.create, findAdminDocById: mock.read, findAdminMutationDocs: mock.batch,
    setAdminDocValues: mock.update, bulkSetAdminDocValues: mock.bulk, findAdminFieldValue: mock.ref,
}));
const id = '6a647bb04a9a6303e5d22078';
const actor = { id, name: 'Admin', email: 'admin@example.invalid', roles: ['super_admin'], permissions: resolvePermissions(['super_admin']) };
const values = { college: id, publisher: 'NIRF', categoryName: 'Engineering', year: 2025, rank: 4, status: 'active' };
const evidence = { sourceUrl: 'https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html', sourceRetrievedAt: '2025-12-26', sourceNote: 'NIRF Engineering rank table.' };
const stored = { ...values, _id: id, updatedAt: new Date('2025-12-25') };

beforeEach(() => {
    mock.create.mockResolvedValue({ _id: id, collegeName: 'College' });
    mock.read.mockResolvedValue(stored);
    mock.batch.mockResolvedValue([stored]);
    mock.update.mockResolvedValue(true);
    mock.bulk.mockResolvedValue(1);
    mock.ref.mockResolvedValue('College');
});

describe('source gates at actual CRUD service boundaries', () => {
    it('blocks unsourced new active rank before writing then accepts evidence-backed rank', async () => {
        const resource = ADMIN_RESOURCES.rankings;
        await expect(createResourceDoc(resource, buildResourceSchema(resource).parse(values), actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(mock.create).not.toHaveBeenCalled();
        const result = await createResourceDoc(resource, buildResourceSchema(resource).parse({ ...values, ...evidence }), actor);
        expect(result.id).toBe(id);
        expect(mock.create).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ sourceUrl: evidence.sourceUrl, sourceNote: evidence.sourceNote, sourceRetrievedAt: expect.any(Date) }));
    });
    it('does not let ordinary CRUD alter a claim without source, allows deactivation', async () => {
        const resource = ADMIN_RESOURCES.rankings;
        await expect(updateResourceDoc(resource, id, { ...values, rank: 5 }, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(mock.update).not.toHaveBeenCalled();
        await expect(updateResourceDoc(resource, id, { ...values, status: 'inactive' }, actor)).resolves.toMatchObject({ id });
        expect(mock.update).toHaveBeenCalledWith(expect.anything(), id, expect.objectContaining({ status: 'inactive' }), expect.objectContaining({ guard: expect.objectContaining({ status: 'active' }) }));
    });
    it('preserves stored provenance when older form fields are omitted', async () => {
        const resource = ADMIN_RESOURCES.rankings;
        mock.read.mockResolvedValueOnce({ ...stored, ...evidence });
        await expect(updateResourceDoc(resource, id, values, actor)).resolves.toMatchObject({ id });
        const payload = mock.update.mock.calls[0][2];
        expect(payload).not.toHaveProperty('sourceUrl');
        expect(payload).not.toHaveProperty('sourceRetrievedAt');
        mock.update.mockClear();
        mock.read.mockResolvedValueOnce({ ...stored, ...evidence });
        await expect(updateResourceDoc(resource, id, { ...values, sourceUrl: undefined }, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(mock.update).not.toHaveBeenCalled();
    });
    it('preflights all selected rows before bulk activation; no partial write or evidence bypass', async () => {
        const resource = ADMIN_RESOURCES.rankings;
        mock.batch.mockResolvedValueOnce([{ ...stored, status: 'inactive' }]);
        await expect(bulkUpdateStatus(resource, [id], 'active', actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(mock.bulk).not.toHaveBeenCalled();
        expect(mock.batch).toHaveBeenCalledWith(expect.anything(), [id], expect.arrayContaining(['sourceUrl', 'sourceRetrievedAt', 'sourceNote']));
        mock.batch.mockResolvedValueOnce([{ ...stored, ...evidence, status: 'inactive' }]);
        await expect(bulkUpdateStatus(resource, [id], 'active', actor)).resolves.toBe(1);
        expect(mock.bulk).toHaveBeenCalledWith(expect.anything(), [id], expect.objectContaining({ status: 'active' }), expect.objectContaining({ $or: [expect.objectContaining({ sourceUrl: evidence.sourceUrl, status: 'inactive' })] }));
    });
    it('rejects date rollover before source policy and exposes editor fields', () => {
        const schema = buildResourceSchema(ADMIN_RESOURCES.rankings);
        expect(schema.safeParse({ ...values, ...evidence, sourceRetrievedAt: '2026-02-31' }).success).toBe(false);
        expect(ADMIN_RESOURCES['exam-dates'].fields.map((field) => field.name)).toContain('sourceRetrievedAt');
        expect(ADMIN_RESOURCES.scholarships.fields.map((field) => field.name)).toContain('sourceNote');
    });
});
