import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ guard: vi.fn(), save: vi.fn(), audit: vi.fn(), invalidate: vi.fn(), path: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermission: mocks.guard }));
vi.mock('@/services/settings.service', () => ({ saveSettings: mocks.save }));
vi.mock('@/services/navigation.service', () => ({ removeNavigationItem: vi.fn(), reorderNavigationItems: vi.fn(), saveNavigationItem: vi.fn() }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('@/lib/revalidate', () => ({ invalidateTags: mocks.invalidate }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.path }));
import { updateSettingsAction } from '@/actions/admin/settings.actions';
const actor = { id: 'staff', roles: ['admin'], permissions: ['settings.manage'] };
beforeEach(() => { vi.resetAllMocks(); mocks.guard.mockResolvedValue(actor); mocks.audit.mockResolvedValue(undefined); });
describe('settings save audit and freshness', () => {
    it('does not audit or invalidate zero actual changes', async () => {
        mocks.save.mockResolvedValue({ ok: true, updated: 0, previous: {}, next: {} });
        expect(await updateSettingsAction({ values: { key: 'same' } })).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mocks.audit).not.toHaveBeenCalled();
        expect(mocks.invalidate).not.toHaveBeenCalled();
    });
    it.each(['WRITE_CONFLICT', 'WRITE_UNCONFIRMED'])('reports partial %s honestly and audits confirmed prior changes only', async code => {
        mocks.save.mockResolvedValue({ ok: false, code, updated: 1, previous: { key: 'old' }, next: { key: 'new' } });
        const result = await updateSettingsAction({ values: { key: 'new', other: 'failed' } });
        expect(result).toMatchObject({ ok: false, code: code === 'WRITE_CONFLICT' ? 'CONFLICT' : 'INTERNAL' });
        expect(result.ok ? '' : result.error).toContain('1 setting(s) confirmed saved');
        expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ actor, action: 'settings.update', previousValues: { key: 'old' }, newValues: { key: 'new' } }));
        expect(mocks.invalidate).toHaveBeenCalledTimes(1);
        expect(mocks.path).toHaveBeenCalledWith('/admin/settings');
    });
});
