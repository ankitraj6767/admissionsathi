import { describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ require: vi.fn(), list: vi.fn(), count: vi.fn(), detail: vi.fn(), write: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermissionPage: mock.require }));
vi.mock('@/services/admin/crud.service', () => ({ listResourceDocs: mock.list, countByStatus: mock.count, getResourceDoc: mock.detail, updateResourceDoc: mock.write }));
vi.mock('@/components/admin/data-table', () => ({ DataTable: () => null }));
vi.mock('@/components/admin/resource-form-loader', () => ({ ResourceFormLoader: () => null }));
vi.mock('@/services/admin/publication-preflight.service', () => ({ publicationPublicRoute: vi.fn(), reviewPublication: vi.fn() }));
import AdminResourceListPage from '@/app/admin/[resource]/page';
import AdminResourceEditPage from '@/app/admin/[resource]/[id]/page';
describe('generic admin read denial', () => {
    it('denied user-list actor cannot reach either list or count query', async () => {
        mock.require.mockRejectedValueOnce(new Error('FORBIDDEN'));
        await expect(AdminResourceListPage({ params: Promise.resolve({ resource: 'users' }), searchParams: Promise.resolve({}) })).rejects.toThrow('FORBIDDEN');
        expect(mock.require).toHaveBeenCalledWith('users.read');
        expect(mock.list).not.toHaveBeenCalled();
        expect(mock.count).not.toHaveBeenCalled();
    });
    it('denied booking-detail actor cannot access private details or mutation path', async () => {
        mock.require.mockRejectedValueOnce(new Error('FORBIDDEN'));
        await expect(AdminResourceEditPage({ params: Promise.resolve({ resource: 'counselling', id: '507f1f77bcf86cd799439011' }) })).rejects.toThrow('FORBIDDEN');
        expect(mock.require).toHaveBeenCalledWith('counselling.read');
        expect(mock.detail).not.toHaveBeenCalled();
        expect(mock.write).not.toHaveBeenCalled();
    });
});
