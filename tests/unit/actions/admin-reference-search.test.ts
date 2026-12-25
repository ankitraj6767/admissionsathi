import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ require: vi.fn(), options: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermission: mocks.require }));
vi.mock('@/services/admin/crud.service', () => ({ getReferenceOptions: mocks.options, buildResourceSchema: vi.fn(), createResourceDoc: vi.fn(), updateResourceDoc: vi.fn(), deleteResourceDoc: vi.fn(), restoreResourceDoc: vi.fn(), bulkUpdateStatus: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));
vi.mock('@/services/audit.service', () => ({ recordAudit: vi.fn() }));
vi.mock('@/lib/counselling/appointment-dispatch-after', () => ({ scheduleAppointmentConfirmationDispatch: vi.fn() }));
import { searchReferenceAction } from '@/actions/admin/crud.actions';
import { AuthorizationError } from '@/lib/auth/rbac';

describe('direct reference search authorization', () => {
    it('denied actor and unregistered label never reach list options', async () => {
        mocks.require.mockRejectedValueOnce(new AuthorizationError());
        expect(await searchReferenceAction('Exam', 'shortName', '')).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(await searchReferenceAction('Exam', 'privateField', '')).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(mocks.options).not.toHaveBeenCalled();
        expect(mocks.require).toHaveBeenCalledExactlyOnceWith('exam.read');
    });
    it('authorized search invokes same actor-bound option read and bounds query', async () => {
        const actor = { id: 'fixture', roles: ['super_admin'], permissions: ['exam.read'] };
        mocks.require.mockResolvedValue(actor);
        mocks.options.mockResolvedValue([{ label: 'JEE', value: 'fixture' }]);
        expect(await searchReferenceAction('Exam', 'shortName', 'JEE')).toMatchObject({ ok: true });
        expect(mocks.options).toHaveBeenCalledWith(actor, 'Exam', 'shortName', 'JEE');
        expect(await searchReferenceAction('Exam', 'shortName', 'a'.repeat(101))).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mocks.options).toHaveBeenCalledTimes(1);
    });
});
