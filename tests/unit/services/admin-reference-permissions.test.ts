import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ read: vi.fn(), list: vi.fn(), update: vi.fn(), create: vi.fn(), denorm: vi.fn() }));
vi.mock('@/db/repositories/admin.repository', async (load) => ({
    ...(await load<Record<string, unknown>>()), findAdminDocById: mocks.read, listAdminReferenceOptions: mocks.list,
    setAdminDocValues: mocks.update, createAdminDoc: mocks.create, findAdminFieldValue: mocks.denorm,
}));
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { buildResourceSchema, getReferenceOptions, updateResourceDoc, createResourceDoc } from '@/services/admin/crud.service';
const id = '507f1f77bcf86cd799439011', other = '507f1f77bcf86cd799439012';
const actor = { id, roles: ['super_admin'], name: 'Fixture', email: 'fixture@example.invalid', permissions: ['news.manage', 'news.read'] };
beforeEach(() => {
    mocks.read.mockResolvedValue({ _id: id, title: 'Update', targetExam: id, targetExamName: 'Recorded exam', status: 'draft' });
    mocks.update.mockResolvedValue(true);
    mocks.denorm.mockResolvedValue('New exam');
});
describe('reference guard at real generic CRUD boundaries', () => {
    it('refuses unauthorized picker labels and target read denial before lookup', async () => {
        await expect(getReferenceOptions(actor, 'Exam', 'shortName')).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(getReferenceOptions(actor, 'Exam', 'privateField')).rejects.toMatchObject({ code: 'NOT_FOUND' });
        expect(mocks.list).not.toHaveBeenCalled();
        mocks.list.mockResolvedValue([{ _id: id, shortName: 'JEE' }]);
        expect(await getReferenceOptions({ ...actor, permissions: [...actor.permissions, 'exam.read'] }, 'Exam', 'shortName', 'JEE')).toEqual([{ label: 'JEE', value: id }]);
        expect(mocks.list).toHaveBeenCalledWith('Exam', 'shortName', 'JEE');
    });
    it('preserves denied unchanged relationships and never queries their target labels', async () => {
        await updateResourceDoc(ADMIN_RESOURCES.news, id, { title: 'New title' }, actor);
        await updateResourceDoc(ADMIN_RESOURCES.news, id, { title: 'Other title', targetExam: id }, actor);
        for (const call of mocks.update.mock.calls) expect(call[2]).not.toHaveProperty('targetExam');
        expect(mocks.denorm).not.toHaveBeenCalled();
    });
    it('rejects crafted unauthorized replacement, clear and create before any target lookup or write', async () => {
        await expect(updateResourceDoc(ADMIN_RESOURCES.news, id, { targetExam: other }, actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(updateResourceDoc(ADMIN_RESOURCES.news, id, { targetExam: undefined }, actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        await expect(createResourceDoc(ADMIN_RESOURCES.news, { targetExam: other }, actor)).rejects.toMatchObject({ code: 'FORBIDDEN' });
        expect(mocks.denorm).not.toHaveBeenCalled(); expect(mocks.update).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled();
    });
    it('authorized explicit optional clear unsets ID and label, omitted field never clears', async () => {
        const allowed = { ...actor, permissions: [...actor.permissions, 'exam.read'] };
        await updateResourceDoc(ADMIN_RESOURCES.news, id, { title: 'Edit' }, allowed);
        expect(mocks.update.mock.calls[0][2]).not.toHaveProperty('targetExam');
        await updateResourceDoc(ADMIN_RESOURCES.news, id, { targetExam: undefined }, allowed);
        expect(mocks.update.mock.calls[1][2]).toMatchObject({ targetExam: undefined, targetExamName: undefined });
        await updateResourceDoc(ADMIN_RESOURCES.news, id, { targetExam: other }, allowed);
        expect(mocks.denorm).toHaveBeenCalledWith('Exam', other, 'shortName');
        expect(mocks.update.mock.calls[2][2]).toMatchObject({ targetExam: other, targetExamName: 'New exam' });
    });
    it('rejects malformed reference IDs at schema boundary and distinguishes blank from missing', () => {
        const schema = buildResourceSchema(ADMIN_RESOURCES.news);
        const base = { title: 'Title', slug: 'title', category: 'exam', status: 'draft', publishDate: '2026-12-25' };
        expect(schema.safeParse({ ...base, targetExam: 'bad' }).success).toBe(false);
        expect(schema.safeParse({ ...base, targetExam: '' }).success).toBe(true);
        expect(schema.safeParse(base).success).toBe(true);
    });
});
