import { bookingActionRevision } from '@/lib/counselling/booking-action-revision';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import type { SessionActor } from '@/lib/auth/rbac';
const session = vi.hoisted(() => ({ actor: null as SessionActor | null }));
vi.mock('@/lib/auth/session', async () => {
    const { AuthenticationError } = await import('@/lib/auth/rbac');
    return { getCurrentActor: async () => session.actor, requireActor: async () => {
        if (!session.actor) throw new AuthenticationError();
        return session.actor;
    } };
});
vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': '203.0.113.19', 'user-agent': 'vitest' }) }));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined, updateTag: () => undefined, unstable_cache: <T>(fn: T) => fn }));
import { cancelBookingAction, rescheduleBookingAction, submitBookingFeedbackAction, createBookingAction } from '@/actions/counselling.actions';
import { submitLeadAction } from '@/actions/lead.actions';
import { scopedIntakeRetryKey } from '@/lib/public-intake-guard';
import { Counsellor, CounsellingBooking } from '@/db/models/counselling.model';
import { Lead } from '@/db/models/lead.model';
import { User } from '@/db/models/user.model';
import { buildDataExport } from '@/services/account.service';

function actor(id = new Types.ObjectId(), roles = ['student'], permissions: string[] = []): SessionActor {
    return { id: String(id), name: 'Student', email: 'same@example.com', roles, permissions };
}
let counter = 0;
async function booking(owner: SessionActor | null, status = 'completed', counsellor?: Types.ObjectId) {
    counter++;
    return CounsellingBooking.create({
        reference: 'TEST' + counter, user: owner?.id, counsellor, studentName: 'Student', phone: '9876543210',
        scheduledAt: new Date(Date.now() + 86_400_000), status, meetingLink: 'https://example.com/private-session',
    });
}
describe('student booking ownership and transition guards', () => {
    it('denies anonymous, another student and staff proxy feedback; owner rates once', async () => {
        const owner = actor();
        const counsellor = await Counsellor.create({ name: 'Test', slug: 'test', email: 'test@example.com' });
        const row = await booking(owner, 'completed', counsellor._id);
        const input = { bookingId: String(row._id), rating: 4, comment: 'Useful' };
        session.actor = null;
        expect(await submitBookingFeedbackAction(input)).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        session.actor = actor();
        expect(await submitBookingFeedbackAction(input)).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        session.actor = actor(undefined, ['admin'], ['counselling.manage']);
        expect(await submitBookingFeedbackAction(input)).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect((await CounsellingBooking.findById(row._id).lean())?.feedback?.rating).toBeUndefined();
        session.actor = owner;
        const results = await Promise.all([submitBookingFeedbackAction(input), submitBookingFeedbackAction({ ...input, rating: 1 })]);
        expect(results.filter(result => result.ok)).toHaveLength(1);
        const updated = await Counsellor.findById(counsellor._id).lean();
        expect(updated?.rating.count).toBe(1);
        expect(updated?.rating.average).toBe((await CounsellingBooking.findById(row._id).lean())?.feedback?.rating);
    });
    it('refuses guest feedback and non-completed sessions', async () => {
        const owner = actor();
        session.actor = owner;
        const guest = await booking(null);
        const future = await booking(owner, 'confirmed');
        expect(await submitBookingFeedbackAction({ bookingId: String(guest._id), rating: 5 })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        expect(await submitBookingFeedbackAction({ bookingId: String(future._id), rating: 5 })).toMatchObject({ ok: false, code: 'CONFLICT' });
    });
    it('refuses foreign, terminal and past-date changes; preserves upcoming owner cancel', async () => {
        const owner = actor();
        const completed = await booking(owner);
        const upcoming = await booking(owner, 'confirmed');
        session.actor = actor();
        expect(await cancelBookingAction({ bookingId: String(upcoming._id), reason: 'Cannot attend', expectedRevision: bookingActionRevision(upcoming) })).toMatchObject({ ok: false, code: 'NOT_FOUND' });
        session.actor = owner;
        expect(await cancelBookingAction({ bookingId: String(completed._id), reason: 'Cannot attend', expectedRevision: bookingActionRevision(completed) })).toMatchObject({ ok: false, code: 'CONFLICT' });
        expect(await rescheduleBookingAction({ bookingId: String(upcoming._id), scheduledAt: new Date(Date.now() - 60_000).toISOString() })).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(await cancelBookingAction({ bookingId: String(upcoming._id), reason: 'Cannot attend', expectedRevision: bookingActionRevision(upcoming) })).toMatchObject({ ok: true });
        expect((await CounsellingBooking.findById(upcoming._id).lean())?.status).toBe('cancelled');
        expect(await cancelBookingAction({ bookingId: String(upcoming._id), reason: 'Cannot attend', expectedRevision: bookingActionRevision(upcoming) })).toMatchObject({ ok: false, code: 'CONFLICT' });
    });
    it('rejects a replay of another account’s booking without returning its private link', async () => {
        const owner = actor();
        const row = await booking(owner, 'confirmed');
        await CounsellingBooking.updateOne({ _id: row._id }, { $set: { idempotencyKey: 'private-key-123' } });
        const input = { name: 'Student', phone: '9876543210', scheduledAt: new Date(Date.now() + 86_400_000).toISOString(), consent: true, idempotencyKey: 'private-key-123' };
        session.actor = actor();
        expect(await createBookingAction(input)).toMatchObject({ ok: false, code: 'CONFLICT' });
        session.actor = owner;
        expect(await createBookingAction(input)).toMatchObject({ ok: true, data: { reference: row.reference } });
    });
});
describe('account export ownership', () => {
    it('exports only user-linked records, not arbitrary matching contact emails or CRM notes', async () => {
        const owner = actor();
        const other = actor();
        await User.create({ _id: owner.id, name: owner.name, email: owner.email, roles: ['student'], status: 'active' });
        const base = { name: 'Student', phone: '9876543231', phoneNormalized: '9876543231', email: owner.email, source: 'counselling_page' };
        await Lead.create([{ ...base, reference: 'OWNED', user: owner.id }, { ...base, reference: 'FOREIGN', user: other.id }, { ...base, reference: 'GUEST' }]);
        const owned = await booking(owner);
        await CounsellingBooking.updateOne({ _id: owned._id }, { $set: { internalNotes: 'Staff-only secret' } });
        await booking(other);
        const data = JSON.parse(await buildDataExport(owner.id));
        expect(data.enquiries.map((lead: { reference: string }) => lead.reference)).toEqual(['OWNED']);
        expect(data.counsellingBookings).toHaveLength(1);
        expect(data.counsellingBookings[0].internalNotes).toBeUndefined();
    });
    it('records session ownership for new enquiries and denies other-account key replay', async () => {
        const owner = actor();
        session.actor = owner;
        const input = { name: 'Student', phone: '9876543242', email: owner.email, consent: true, source: 'homepage_counselling_form', idempotencyKey: 'owner-lead-key' };
        expect(await submitLeadAction(input)).toMatchObject({ ok: true });
        expect(String((await Lead.findOne({ idempotencyKey: scopedIntakeRetryKey('lead:public:homepage_counselling_form', input.idempotencyKey) }).lean())?.user)).toBe(owner.id);
        session.actor = actor();
        expect(await submitLeadAction(input)).toMatchObject({ ok: false, code: 'CONFLICT' });
    });
});
