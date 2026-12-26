import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionActor } from '@/lib/auth/rbac';
const mocks = vi.hoisted(() => ({
    actor: null as SessionActor | null,
    owner: vi.fn(), feedback: vi.fn(), cancel: vi.fn(), reschedule: vi.fn(), create: vi.fn(), revalidate: vi.fn(),
}));
vi.mock('@/lib/auth/session', async () => {
    const { AuthenticationError } = await import('@/lib/auth/rbac');
    return { getCurrentActor: async () => mocks.actor, requireActor: async () => {
        if (!mocks.actor) throw new AuthenticationError();
        return mocks.actor;
    } };
});
vi.mock('@/services/counselling.service', () => ({
    getBookingOwner: mocks.owner, submitBookingFeedback: mocks.feedback, cancelBooking: mocks.cancel,
    rescheduleBooking: mocks.reschedule, createBookingFromForm: mocks.create,
}));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: async () => ({ success: true }), RATE_LIMITS: { bookingCreate: {} } }));
import { submitBookingFeedbackAction, cancelBookingAction, rescheduleBookingAction, createBookingAction } from '@/actions/counselling.actions';
const bookingId = '507f1f77bcf86cd799439011';
const owner: SessionActor = { id: '507f1f77bcf86cd799439012', name: 'Owner', email: 'a@example.com', roles: ['student'], permissions: [] };
const other: SessionActor = { ...owner, id: '507f1f77bcf86cd799439013' };
beforeEach(() => { vi.clearAllMocks(); mocks.actor = null; mocks.owner.mockResolvedValue({ userId: owner.id }); mocks.feedback.mockResolvedValue(true); });
describe('student booking authorization at server action boundary', () => {
    it('rejects anonymous before looking up booking, and rejects a different owner', async () => {
        expect(await submitBookingFeedbackAction({ bookingId, rating: 5 })).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        expect(mocks.owner).not.toHaveBeenCalled();
        mocks.actor = other;
        expect(await submitBookingFeedbackAction({ bookingId, rating: 5 })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(mocks.feedback).not.toHaveBeenCalled();
    });
    it('never permits staff to impersonate student feedback, but permits the actual owner', async () => {
        mocks.actor = { ...other, roles: ['admin'], permissions: ['counselling.manage'] };
        expect(await submitBookingFeedbackAction({ bookingId, rating: 5 })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        mocks.actor = owner;
        expect(await submitBookingFeedbackAction({ bookingId, rating: 5, comment: 'good' })).toMatchObject({ ok: true });
        expect(mocks.feedback).toHaveBeenCalledWith({ bookingId, ownerId: owner.id, rating: 5, comment: 'good' });
    });
    it('does not revalidate when completion or first-rating check refuses the write', async () => {
        mocks.actor = owner; mocks.feedback.mockResolvedValue(false);
        expect(await submitBookingFeedbackAction({ bookingId, rating: 5 })).toMatchObject({ ok: false, code: 'CONFLICT' });
        expect(mocks.revalidate).not.toHaveBeenCalled();
    });
    it('rejects foreign cancellation, invalid IDs and past rescheduling without mutation', async () => {
        mocks.actor = other;
        expect(await cancelBookingAction({ bookingId, reason: 'Cannot attend' })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        mocks.actor = owner;
        expect(await cancelBookingAction({ bookingId: 'invalid', reason: 'Cannot attend' })).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(await rescheduleBookingAction({ bookingId, scheduledAt: '2020-01-01T00:00:00Z' })).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mocks.cancel).not.toHaveBeenCalled();
        expect(mocks.reschedule).not.toHaveBeenCalled();
    });
    it('passes the authenticated owner to mutations; creates guest bookings without asserting ownership', async () => {
        mocks.actor = owner;
        expect(await cancelBookingAction({ bookingId, reason: 'Cannot attend' })).toMatchObject({ ok: false, code: 'CONFLICT' });
        expect(mocks.cancel).not.toHaveBeenCalled();
        expect(await cancelBookingAction({ bookingId, reason: 'Cannot attend', expectedRevision: 'a'.repeat(64) })).toMatchObject({ ok: true });
        expect(mocks.cancel).toHaveBeenCalledWith(bookingId, 'Cannot attend', owner.id, 'a'.repeat(64));
        mocks.actor = null;
        mocks.create.mockResolvedValue({ reference: 'GUEST', scheduledAt: new Date(Date.now() + 3600_000), status: 'requested' });
        expect(await createBookingAction({ name: 'Guest', phone: '9876543210', scheduledAt: new Date(Date.now() + 3600_000).toISOString(), consent: true, idempotencyKey: 'guest-form-1' })).toMatchObject({ ok: true, data: { status: 'requested', reference: 'GUEST' }, message: 'Request received. Your preferred time is not yet confirmed.' });
        expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ userId: undefined }));
    });
});
