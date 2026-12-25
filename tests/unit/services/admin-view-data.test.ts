import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ list: vi.fn(), get: vi.fn(), write: vi.fn() }));
vi.mock('@/db/repositories/admin.repository', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), paginateAdminDocs: mocks.list, findAdminDocById: mocks.get, setAdminDocValues: mocks.write }));
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { listResourceDocs, getResourceDoc } from '@/services/admin/crud.service';
const id = '507f1f77bcf86cd799439011';

describe('generic admin views narrow DB reads and returned payloads', () => {
    it('queries only visible list projection and strips hidden unexpected repository fields again', async () => {
        mocks.list.mockResolvedValue({ items: [{ _id: id, name: 'Fixture', email: 'user@example.invalid', passwordHash: 'secret', profile: { dateOfBirth: 'private' }, phone: 'private-phone' }], total: 1, page: 1, pageSize: 20, totalPages: 1, hasNext: false, hasPrev: false });
        const result = await listResourceDocs(ADMIN_RESOURCES.users, { q: 'fixture', sort: 'name', order: 'asc' });
        expect(mocks.list).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ projection: { _id: 1, name: 1, email: 1, roles: 1, status: 1, lastLoginAt: 1, createdAt: 1, selfClosedAt: 1 }, sort: { name: 1, _id: 1 } }));
        expect(result.items).toEqual([{ _id: id, name: 'Fixture', email: 'user@example.invalid' }]);
        expect(mocks.write).not.toHaveBeenCalled();
    });
    it('uses an independent positive detail projection and returns only fields that the configured editor or header uses', async () => {
        mocks.get.mockResolvedValue({ _id: id, reference: 'BK261200001', studentName: 'Fixture', phone: 'fixture', meetingLink: 'https://meet.example.org/?pwd=fixture', reservationRevision: 'private-revision', payload: { token: 'private-token' } });
        const result = await getResourceDoc(ADMIN_RESOURCES.counselling, id);
        expect(mocks.get).toHaveBeenCalledWith(expect.anything(), id, false, expect.objectContaining({ reference: 1, studentName: 1, meetingLink: 1, updatedAt: 1 }));
        expect(result).toMatchObject({ reference: 'BK261200001', meetingLink: 'https://meet.example.org/?pwd=fixture' });
        expect(JSON.stringify(result)).not.toContain('private');
        expect(mocks.write).not.toHaveBeenCalled();
    });
});
