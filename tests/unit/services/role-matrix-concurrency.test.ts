import { beforeEach, describe, expect, it, vi } from 'vitest';
import { roleRevision } from '@/lib/auth/role-revision';
import { updateRolePermissionsAction } from '@/actions/admin/role.actions';
import { setRolePermissions } from '@/db/repositories/role.repository';

const id = '6a647bb04a9a6303e5d22078';
const date = new Date('2026-12-25T00:00:00Z');
const snapshot = { id, updatedAt: date, permissions: ['article.read'] };
const revision = roleRevision(snapshot);
const mock = vi.hoisted(() => ({ actor: vi.fn(), role: vi.fn(), save: vi.fn(), audit: vi.fn(), update: vi.fn(), lean: vi.fn(), exec: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermission: mock.actor }));
vi.mock('@/services/role.service', () => ({ getRoleByKey: mock.role, updateRolePermissions: mock.save }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mock.audit }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: vi.fn() }));
vi.mock('@/db/models/role.model', () => ({ Role: { findOneAndUpdate: mock.update }, Permission: {} }));
beforeEach(() => {
    mock.actor.mockResolvedValue({ id, roles: ['super_admin'], permissions: ['roles.manage'] });
    mock.role.mockResolvedValue({ ...snapshot, key: 'content_editor', name: 'Editor', revision });
    mock.save.mockResolvedValue({ ok: true, revision: 'next-revision' });
    mock.update.mockReturnValue({ lean: mock.lean });
    mock.lean.mockReturnValue({ exec: mock.exec });
    mock.exec.mockResolvedValue({ key: 'content_editor', permissions: ['article.update'] });
});

describe('optimistic role editor concurrency', () => {
    it('binds revision to exact role ID, timestamp and permission array', () => {
        expect(roleRevision({ ...snapshot, updatedAt: date.toISOString() })).toBe(revision);
        expect(roleRevision({ ...snapshot, id: 'different' })).not.toBe(revision);
        expect(roleRevision({ ...snapshot, permissions: ['article.update'] })).not.toBe(revision);
    });
    it('rejects stale or missing browser revisions before any write', async () => {
        for (const expectedRevision of [undefined, 'a'.repeat(64)]) {
            expect(await updateRolePermissionsAction({ roleKey: 'content_editor', permissions: ['article.update'], expectedRevision })).toMatchObject({ ok: false, code: 'STALE' });
        }
        expect(mock.save).not.toHaveBeenCalled();
        expect(mock.audit).not.toHaveBeenCalled();
    });
    it('audits successful CAS only and returns new revision', async () => {
        expect(await updateRolePermissionsAction({ roleKey: 'content_editor', permissions: ['article.update', 'article.update'], expectedRevision: revision })).toMatchObject({ ok: true, data: { count: 1, revision: 'next-revision' } });
        expect(mock.save).toHaveBeenCalledWith('content_editor', ['article.update'], expect.objectContaining(snapshot), id);
        expect(mock.audit).toHaveBeenCalledOnce();
        mock.save.mockResolvedValueOnce({ ok: false });
        mock.audit.mockClear();
        expect(await updateRolePermissionsAction({ roleKey: 'content_editor', permissions: ['article.update'], expectedRevision: revision })).toMatchObject({ ok: false, code: 'STALE' });
        expect(mock.audit).not.toHaveBeenCalled();
    });
    it('uses exact atomic DB predicate rather than check-then-unconditional write', async () => {
        await setRolePermissions('content_editor', ['article.update'], snapshot, id);
        expect(mock.update).toHaveBeenCalledWith({ _id: id, key: 'content_editor', permissions: ['article.read'], updatedAt: date }, { $set: { permissions: ['article.update'], updatedBy: id } }, { new: true, runValidators: true });
        mock.update.mockClear();
        expect(await setRolePermissions('super_admin', [], snapshot, id)).toBeNull();
        expect(await setRolePermissions('student', ['users.manage'], snapshot, id)).toBeNull();
        expect(mock.update).not.toHaveBeenCalled();
    });
});
