import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createResourceAction, updateResourceAction } from '@/actions/admin/crud.actions';
import type { AppointmentDispatchTicket } from '@/lib/counselling/appointment-notice';

const mocks = vi.hoisted(() => ({
    create: vi.fn(), update: vi.fn(), schedule: vi.fn(), audit: vi.fn(async () => undefined),
}));
vi.mock('@/lib/auth/session', () => ({ requirePermission: vi.fn(async () => ({ id: 'admin', roles: ['super_admin'], permissions: ['counselling.manage'] })) }));
vi.mock('@/lib/auth/admin-mutation', () => ({
    ensureAdminStaff: vi.fn(), isAllowedReferenceLabel: vi.fn(), prepareAdminMutationValues: (_resource: unknown, values: unknown) => values,
}));
vi.mock('@/services/admin/crud.service', () => ({
    buildResourceSchema: vi.fn(() => ({ safeParse: (values: unknown) => ({ success: true, data: values }) })),
    createResourceDoc: mocks.create, updateResourceDoc: mocks.update,
}));
vi.mock('@/lib/counselling/appointment-dispatch-after', () => ({ scheduleAppointmentConfirmationDispatch: mocks.schedule }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('@/lib/revalidate', () => ({ invalidateTags: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), updateTag: vi.fn() }));

const ticket: AppointmentDispatchTicket = { bookingId: 'a'.repeat(24), revision: 'b'.repeat(32), status: 'confirmed', scheduledAt: '2090-01-01T05:00:00.000Z', digest: 'c'.repeat(64) };
const values = { status: 'confirmed' };
describe('admin booking action ticket handoff', () => {
    beforeEach(() => vi.clearAllMocks());
    it('schedules after the committed service result, without returning the internal ticket', async () => {
        mocks.update.mockResolvedValue({ id: ticket.bookingId, label: 'BK-1', previous: { status: 'requested' }, appointmentDispatch: ticket });
        const result = await updateResourceAction('counselling', ticket.bookingId, values);
        expect(result).toMatchObject({ ok: true, data: { id: ticket.bookingId } });
        expect(JSON.stringify(result)).not.toContain(ticket.revision);
        expect(mocks.schedule).toHaveBeenCalledWith(ticket);
        expect(mocks.schedule.mock.invocationCallOrder[0]).toBeGreaterThan(mocks.update.mock.invocationCallOrder[0]);
    });
    it('does not schedule a real ticket on failed commit or ineligible manual booking', async () => {
        mocks.update.mockRejectedValueOnce(new Error('reservation failed'));
        expect(await updateResourceAction('counselling', ticket.bookingId, values)).toMatchObject({ ok: false });
        expect(mocks.schedule).not.toHaveBeenCalled();
        mocks.create.mockResolvedValueOnce({ id: ticket.bookingId, label: 'Manual' });
        expect(await createResourceAction('counselling', values)).toMatchObject({ ok: true });
        expect(mocks.schedule).toHaveBeenCalledWith(undefined);
    });
});
