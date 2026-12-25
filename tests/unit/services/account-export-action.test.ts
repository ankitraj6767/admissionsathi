import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({ actor: vi.fn(), read: vi.fn(), rate: vi.fn(), audit: vi.fn(), log: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requireActor: mock.actor }));
vi.mock('@/services/account-export.service', () => ({ buildAccountExport: mock.read }));
vi.mock('@/services/account.service', () => ({}));
vi.mock('@/services/audit.service', () => ({ recordAudit: vi.fn(), recordRequiredAudit: mock.audit }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mock.rate }));
vi.mock('@/lib/logger', () => ({ logger: { warn: mock.log } }));
vi.mock('@/services/password-recovery.service', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
import { exportMyDataAction } from '@/actions/account.actions';
import { AuthenticationError } from '@/lib/auth/rbac';

const actor = { id: '507f1f77bcf86cd799439011', name: 'Owner', email: 'owner@example.invalid', roles: ['student'], permissions: [] };
const result = { json: '{"account":{"email":"PRIVATE_ACCOUNT_EMAIL"}}', partial: true, sections: { savedItems: { included: 500, moreRecords: true, recordLimit: 500, sizeLimited: false } } };
beforeEach(() => {
    vi.resetAllMocks();
    mock.actor.mockResolvedValue(actor);
    mock.rate.mockResolvedValue({ success: true });
    mock.read.mockResolvedValue(result);
    mock.audit.mockResolvedValue(undefined);
});

describe('explicit private account export release', () => {
    it('requires owner auth before any export read, audit or rate-limited work', async () => {
        mock.actor.mockRejectedValue(new AuthenticationError());
        expect(await exportMyDataAction()).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        expect(mock.read).not.toHaveBeenCalled();
        expect(mock.audit).not.toHaveBeenCalled();
    });
    it('uses only current actor id and metadata-only required audit, discloses partial coverage', async () => {
        const call = exportMyDataAction as (...args: unknown[]) => ReturnType<typeof exportMyDataAction>;
        expect(await call({ userId: 'foreign' })).toMatchObject({ ok: true, data: { json: result.json, partial: true } });
        expect(mock.read).toHaveBeenCalledExactlyOnceWith(actor.id);
        expect(mock.audit).toHaveBeenCalledExactlyOnceWith({
            actor, action: 'account.export', entity: 'User', entityId: actor.id, newValues: { partial: true, sections: result.sections },
        });
        expect(JSON.stringify(mock.audit.mock.calls)).not.toContain('PRIVATE_ACCOUNT_EMAIL');
    });
    it('does not release a file if any strict read or required audit fails', async () => {
        mock.read.mockRejectedValueOnce(new Error('RAW_PRIVATE_DB_PAYLOAD'));
        expect(await exportMyDataAction()).toMatchObject({ ok: false, code: 'INTERNAL' });
        expect(mock.audit).not.toHaveBeenCalled();
        mock.audit.mockRejectedValueOnce(new Error('RAW_AUDIT_FAILURE'));
        expect(await exportMyDataAction()).toMatchObject({ ok: false, code: 'INTERNAL' });
        expect(JSON.stringify(mock.log.mock.calls)).not.toContain('RAW_');
    });
    it('limits repeated export work before reading data', async () => {
        mock.rate.mockResolvedValue({ success: false });
        expect(await exportMyDataAction()).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
        expect(mock.read).not.toHaveBeenCalled();
    });
});
