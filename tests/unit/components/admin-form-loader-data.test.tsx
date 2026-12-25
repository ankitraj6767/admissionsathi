import { describe, expect, it, vi } from 'vitest';
vi.mock('@/services/admin/crud.service', () => ({ getReferenceOptions: vi.fn().mockResolvedValue([]) }));
vi.mock('@/components/admin/resource-form', () => ({ ResourceForm: () => null }));
import { ResourceFormLoader } from '@/components/admin/resource-form-loader';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
describe('server-to-client form data boundary', () => {
    it('passes only configured editable account fields even if a server caller supplied hidden fields', async () => {
        const element = await ResourceFormLoader({ resource: ADMIN_RESOURCES.users, actor: { id: 'fixture', name: 'Staff', email: 'staff@example.invalid', roles: ['super_admin'], permissions: ['users.read', 'users.manage'] }, mode: 'edit', docId: 'fixture', canDelete: false, initialValues: { name: 'Fixture', email: 'fixture@example.invalid', roles: ['student'], status: 'active', extraPermissions: [], credentialVersion: 9, passwordHash: 'fixture-secret-hash', passwordReset: { tokenHash: 'fixture-secret-token' }, emailVerification: { tokenHash: 'fixture-secret-mailbox' }, profile: { dateOfBirth: 'fixture-private' } } });
        const props = element.props as Record<string, unknown>;
        expect(props.initialValues).toEqual({ name: 'Fixture', email: 'fixture@example.invalid', roles: ['student'], status: 'active', extraPermissions: [] });
        expect(JSON.stringify(props)).not.toMatch(/fixture-secret|fixture-private|credentialVersion/);
    });
});
