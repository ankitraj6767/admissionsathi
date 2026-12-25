import { beforeEach, describe, expect, it, vi } from 'vitest';
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';
import { anonymiseUser } from '@/db/repositories/user.repository';
import { deleteMyAccountAction } from '@/actions/account.actions';
const id = '6a647bb04a9a6303e5d22078';
const mocks = vi.hoisted(() => ({ actor: vi.fn(), update: vi.fn(), exec: vi.fn(), close: vi.fn(), audit: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: vi.fn() }));
vi.mock('@/db/models/user.model', () => ({ User: { updateOne: mocks.update }, VerificationToken: {} }));
vi.mock('@/lib/auth/session', () => ({ requireActor: mocks.actor }));
vi.mock('@/services/account.service', () => ({ closeAccount: mocks.close }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
beforeEach(() => {
    mocks.update.mockReturnValue({ exec: mocks.exec });
    vi.clearAllMocks();
    mocks.exec.mockResolvedValue({ matchedCount: 1 });
    mocks.close.mockResolvedValue({ savedCleanupPending: false });
    mocks.actor.mockResolvedValue({ id, email: 'owner@example.invalid', roles: ['super_admin'], permissions: ['users.manage'] });
});
describe('self-service closure safety', () => {
    it('refuses a signed-in staff account before any closure or audit', async () => {
        expect(await deleteMyAccountAction()).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(mocks.close).not.toHaveBeenCalled();
        expect(mocks.audit).not.toHaveBeenCalled();
    });
    it('preserves student closure and audit', async () => {
        mocks.actor.mockResolvedValue({ id, email: 'student@example.invalid', roles: ['student'], permissions: [] });
        expect(await deleteMyAccountAction()).toMatchObject({ ok: true, data: { savedCleanupPending: false } });
        expect(mocks.close).toHaveBeenCalledWith(id);
        expect(mocks.audit).toHaveBeenCalledOnce();
    });
    it('truthfully reports confirmed closure with pending cleanup even if the post-closure audit fails', async () => {
        mocks.actor.mockResolvedValue({ id, email: 'student@example.invalid', roles: ['student'], permissions: [] });
        mocks.close.mockResolvedValueOnce({ savedCleanupPending: true });
        mocks.audit.mockRejectedValueOnce(new Error('unavailable audit'));
        expect(await deleteMyAccountAction()).toMatchObject({ ok: true, data: { savedCleanupPending: true }, message: 'Your account has been closed. Saved-item cleanup is pending.' });
        expect(mocks.close).toHaveBeenCalledExactlyOnceWith(id);
    });
    it('uses an atomic no-staff predicate and actual unsets for login credentials and identifiers', async () => {
        await anonymiseUser(id);
        expect(mocks.update).toHaveBeenCalledWith({
            _id: id, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter(),
            roles: { $nin: expect.arrayContaining(['super_admin', 'admin', 'content_editor']) },
        }, expect.objectContaining({ $set: expect.objectContaining({ selfClosedAt: expect.any(Date), selfClosureSavedCleanupAt: expect.any(Date), deletedAt: expect.any(Date), isDeleted: true }), $unset: expect.objectContaining({ passwordHash: '', phone: '', image: '', passwordReset: '', emailVerification: '' }) }));
        mocks.exec.mockResolvedValueOnce({ matchedCount: 0 });
        await expect(anonymiseUser(id)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    });
});
