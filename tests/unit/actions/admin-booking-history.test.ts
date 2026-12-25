import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ require: vi.fn(), read: vi.fn(), write: vi.fn(), create: vi.fn(), remove: vi.fn(), audit: vi.fn(), dispatch: vi.fn(), cancel: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermission: mocks.require }));
vi.mock('@/db/repositories/admin.repository', async (load) => ({
    ...(await load<Record<string, unknown>>()), findAdminDocById: mocks.read, setAdminDocValues: mocks.write, createAdminDoc: mocks.create, deleteAdminDoc: mocks.remove,
}));
vi.mock('@/db/repositories/booking-reservation.repository', async (load) => ({ ...(await load<Record<string,unknown>>()), cancelLegacyAdminBookingNotices: mocks.cancel }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), updateTag: vi.fn(), unstable_cache: <T>(fn: T) => fn }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('@/lib/counselling/appointment-dispatch-after', () => ({ scheduleAppointmentConfirmationDispatch: mocks.dispatch }));
import { createResourceAction, deleteResourceAction, updateResourceAction } from '@/actions/admin/crud.actions';
import { AuthorizationError } from '@/lib/auth/rbac';
const id = '507f1f77bcf86cd799439011', counsellor = '507f1f77bcf86cd799439012';
const actor = { id, roles: ['support_agent'], name: 'Staff', email: 'staff@example.invalid', permissions: ['counselling.read', 'counselling.manage'] };
const form = { studentName: 'Fixture', phone: '9876500000', type: 'general', status: 'requested' };
const prior = { ...form, _id: id, reference:'BK1', source:'website', email:'original@example.invalid', counsellor, scheduledAt:new Date('2090-01-01T00:00:00Z'), durationMinutes:30, status:'confirmed', reservationRevision:'a'.repeat(32) };
beforeEach(() => {
    mocks.require.mockResolvedValue(actor);
    mocks.read.mockResolvedValue(prior);
    mocks.write.mockResolvedValue(true);
    mocks.cancel.mockResolvedValue(undefined);
});
describe('direct generic booking action history guard', () => {
    it('rejects fabricated outcomes, rewritten submitted contact and permanent delete before write or audit', async () => {
        expect(await updateResourceAction('counselling', id, { type:'general', status:'completed' })).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await updateResourceAction('counselling', id, { type:'general', status:'confirmed', email:'replacement@example.invalid' })).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await createResourceAction('counselling', {...form,status:'no_show'})).toMatchObject({ok:false,code:'CONFLICT'});
        expect(await deleteResourceAction('counselling', id)).toMatchObject({ok:false,code:'CONFLICT'});
        expect(mocks.write).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.remove).not.toHaveBeenCalled();
        expect(mocks.audit).not.toHaveBeenCalled();
        expect(mocks.dispatch).not.toHaveBeenCalled();
        expect(mocks.require).toHaveBeenCalledWith('counselling.manage');
    });
    it('permits explicit cancellation without changing submitted identity or dispatching new confirmation', async () => {
        expect(await updateResourceAction('counselling',id,{type:'general',status:'cancelled',cancellationReason:'Cancelled by staff'})).toMatchObject({ok:true});
        expect(mocks.write).toHaveBeenCalledWith(expect.anything(),id,expect.objectContaining({status:'cancelled',reservationRevision:undefined}),expect.objectContaining({guard:expect.objectContaining({reservationRevision:prior.reservationRevision})}));
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('email');
        expect(mocks.write.mock.calls[0][2]).not.toHaveProperty('studentName');
        expect(mocks.cancel).toHaveBeenCalledWith(id,undefined,prior.reservationRevision);
        expect(mocks.dispatch).toHaveBeenCalledWith(undefined);
        expect(mocks.audit).toHaveBeenCalledTimes(1);
    });
    it('retains existing action-level permission denial before lookup', async () => {
        mocks.require.mockRejectedValueOnce(new AuthorizationError());
        expect(await updateResourceAction('counselling',id,{type:'general',status:'cancelled'})).toMatchObject({ok:false,code:'FORBIDDEN'});
        expect(mocks.read).not.toHaveBeenCalled();
    });
});
