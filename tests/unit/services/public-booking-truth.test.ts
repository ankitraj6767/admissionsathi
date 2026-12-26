import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bookingActionRevision } from '@/lib/counselling/booking-action-revision';
import { createBookingFromForm, rescheduleBooking, cancelBooking, getBookingsForUser } from '@/services/counselling.service';
import { safeRecordedMeetingLink } from '@/lib/counselling/meeting-link';
import type { BookingFormInput } from '@/schemas/counselling.schema';

const mocks = vi.hoisted(() => ({
    find: vi.fn(), create: vi.fn(), lead: vi.fn(), activity: vi.fn(), notify: vi.fn(),
    audit: vi.fn(), slots: vi.fn(), cancelNotices: vi.fn(), pick: vi.fn(), counsellor: vi.fn(), getById: vi.fn(), update: vi.fn(), reference: vi.fn(), listOwner: vi.fn(),
}));
vi.mock('@/db/repositories/counsellor.repository', () => ({
    findBookingByIdempotencyKey: mocks.find, createBooking: mocks.create, cancelQueuedBookingAppointmentNotices: mocks.cancelNotices,
    generateBookingReference: mocks.reference, pickCounsellorForAssignment: mocks.pick,
    getCounsellorBySlug: mocks.counsellor, getBookingById: mocks.getById, updateUpcomingBooking: mocks.update, listBookingsForUser: mocks.listOwner,
}));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: (v: unknown) => v }));
vi.mock('@/db/repositories/lead.repository', () => ({
    normalizePhone: (s: string) => s.replace(/\D/g, '').slice(-10), addLeadActivity: mocks.activity,
}));
vi.mock('@/services/lead.service', () => ({ createLeadFromForm: mocks.lead }));
vi.mock('@/services/counselling-public.service', () => ({ getAvailableSlots: mocks.slots }));
vi.mock('@/services/notification.service', () => ({ queueNotification: mocks.notify }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn() } }));

const form = (extra: Partial<BookingFormInput & {userId: string}> = {}): BookingFormInput & { userId?: string } => ({
    type: 'general', mode: 'Video Call', name: 'Student', phone: '9876543210',
    email: 'student@example.com', consent: true, scheduledAt: new Date(Date.now() + 3 * 86400000).toISOString(),
    idempotencyKey: 'request-token-123', ...extra,
});
const stored = (extra: Record<string, unknown> = {}) => ({
    _id: 'booking-1', reference: 'BK-001', studentName: 'Student', phone: '9876543210',
    email: 'student@example.com', scheduledAt: new Date(form().scheduledAt), status: 'requested',
    mode: 'Video Call', ...extra,
});

beforeEach(() => {
    vi.resetAllMocks();
    mocks.find.mockResolvedValue(null); mocks.pick.mockResolvedValue(null);
    mocks.reference.mockResolvedValue('BK-001');
    mocks.lead.mockResolvedValue({ lead: { _id: 'lead-1' } });
    mocks.create.mockImplementation(async data => ({ _id: 'booking-1', ...data }));
    mocks.update.mockResolvedValue(stored());
    mocks.activity.mockResolvedValue(undefined);
    mocks.cancelNotices.mockResolvedValue(undefined);
});

describe('counselling request truth', () => {
    it('records an unassigned future request, no invented booking link or reminders', async () => {
        const input = form();
        const result = await createBookingFromForm(input);
        expect(result).toMatchObject({ reference: 'BK-001', status: 'requested', scheduledAt: new Date(input.scheduledAt) });
        expect(result.meetingLink).toBeUndefined();
        expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ status: 'requested', scheduledAt: new Date(input.scheduledAt) }));
        expect(mocks.create.mock.calls[0]![0]).not.toHaveProperty('meetingLink');
        expect(mocks.lead).toHaveBeenCalledWith(expect.objectContaining({ source: 'counselling_page' }), { notifyStudent: false, scope: 'booking', legacyKey: input.idempotencyKey + '-lead' });
        expect(mocks.notify.mock.calls.map(([v]) => [v.event, v.channel])).toEqual([['booking.requested', 'email'], ['booking.requested', 'whatsapp']]);
        for (const [v] of mocks.notify.mock.calls) {
            expect(v.body).toContain('not a confirmed appointment');
            expect(v.variables).not.toHaveProperty('meetingLink');
            expect(v).not.toHaveProperty('scheduledFor');
        }
        expect(mocks.activity).toHaveBeenCalledWith(expect.objectContaining({ title: expect.stringContaining('Counselling requested') }));
    });
    it('never treats a staff meeting template and counsellor preference as availability', async () => {
        mocks.counsellor.mockResolvedValue({ _id: 'c1', name: 'Counsellor', status: 'active', isAcceptingLeads: true, freeSessionMinutes: 45, meetingLinkTemplate: 'https://meet.google.com/example' });
        const input = form({ counsellorSlug: 'c1', email: '' });
        mocks.slots.mockResolvedValue([{ iso: input.scheduledAt }]);
        const result = await createBookingFromForm(input);
        expect(result).toMatchObject({ status: 'requested', counsellorName: 'Counsellor' });
        expect(result.meetingLink).toBeUndefined();
        expect(mocks.notify.mock.calls.map(([v]) => v.channel)).toEqual(['whatsapp']);
    });
    it('never silently discards a named preference for stale or deleted profiles', async () => {
        const input = form({ counsellorSlug: 'c1' });
        for (const profile of [null, { status: 'active', isAcceptingLeads: false }, { status: 'active', isAcceptingLeads: true, isDeleted: true }, { status: 'archived', isAcceptingLeads: true }]) {
            mocks.counsellor.mockResolvedValueOnce(profile);
            await expect(createBookingFromForm(input)).rejects.toThrow(/preferred counsellor is no longer available/i);
        }
        expect(mocks.lead).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.notify).not.toHaveBeenCalled();
    });
    it('checks current named preference time and mode before writing and preserves exact old replay', async () => {
        const input = form({ counsellorSlug: 'c1' });
        mocks.counsellor.mockResolvedValue({ _id: 'c1', status: 'active', isAcceptingLeads: true, sessionModes: ['Phone Call'] });
        await expect(createBookingFromForm(input)).rejects.toThrow(/does not offer/i);
        mocks.counsellor.mockResolvedValue({ _id: 'c1', status: 'active', isAcceptingLeads: true });
        mocks.slots.mockResolvedValue([]);
        await expect(createBookingFromForm(input)).rejects.toThrow(/preferred time is no longer listed/i);
        expect(mocks.lead).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
        mocks.find.mockResolvedValue(stored({ counsellorName: 'Previous confirmed preference' }));
        expect(await createBookingFromForm(input)).toMatchObject({ reference: 'BK-001' });
        expect(mocks.notify).not.toHaveBeenCalled();
    });
    it('replays same owner and contact without writes or notifications, hiding pending or placeholder links', async () => {
        mocks.find.mockResolvedValue(stored({ meetingLink: 'https://meet.example.org/admission-sathi' }));
        expect(await createBookingFromForm(form())).toMatchObject({ status: 'requested', meetingLink: undefined });
        mocks.find.mockResolvedValue(stored({ status: 'confirmed', meetingLink: 'https://meet.example.org/admission-sathi' }));
        expect(await createBookingFromForm(form())).toMatchObject({ status: 'confirmed', meetingLink: undefined });
        mocks.find.mockResolvedValue(stored({ status: 'confirmed', meetingLink: 'https://meet.google.com/abc-defg-hij' }));
        expect(await createBookingFromForm(form())).toMatchObject({ status: 'confirmed', meetingLink: undefined });
        const owner = '507f1f77bcf86cd799439011';
        mocks.find.mockResolvedValue(stored({ user: owner, status: 'confirmed', meetingLink: 'https://meet.google.com/abc-defg-hij' }));
        expect(await createBookingFromForm(form({ userId: owner }))).toMatchObject({ status: 'confirmed', meetingLink: 'https://meet.google.com/abc-defg-hij' });
        mocks.find.mockResolvedValue(stored({ status: 'cancelled', meetingLink: 'https://meet.google.com/abc-defg-hij' }));
        expect(await createBookingFromForm(form())).toMatchObject({ status: 'cancelled', meetingLink: undefined });
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.lead).not.toHaveBeenCalled();
        expect(mocks.notify).not.toHaveBeenCalled();
    });
    it('rejects owner mismatch and changed guest contact without revealing or mutating anything', async () => {
        mocks.find.mockResolvedValue(stored({ user: 'someone-else' }));
        await expect(createBookingFromForm(form())).rejects.toThrow(/unable to reuse/i);
        mocks.find.mockResolvedValue(stored());
        await expect(createBookingFromForm(form({ phone: '9999999999' }))).rejects.toThrow(/unable to reuse/i);
        await expect(createBookingFromForm(form({ email: 'other@example.com' }))).rejects.toThrow(/unable to reuse/i);
        expect(mocks.create).not.toHaveBeenCalled();
    });
    it('handles concurrent duplicate keys without repeating the winning booking notifications', async () => {
        mocks.find.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce(stored());
        mocks.create.mockRejectedValue({ code: 11000 });
        expect(await createBookingFromForm(form())).toMatchObject({ reference: 'BK-001', status: 'requested' });
        expect(mocks.create).toHaveBeenCalledTimes(1);
        expect(mocks.notify).not.toHaveBeenCalled();
        expect(mocks.activity).not.toHaveBeenCalled();
    });
    it('retries a unique reference collision under the same hashed booking key and sends only the persisted reference', async () => {
        mocks.reference.mockResolvedValueOnce('BK-OLD').mockResolvedValueOnce('BK-NEW');
        mocks.create.mockRejectedValueOnce({ code: 11000 });
        const result = await createBookingFromForm(form());
        expect(result.reference).toBe('BK-NEW');
        expect(mocks.create).toHaveBeenCalledTimes(2);
        expect(mocks.create.mock.calls[0][0].idempotencyKey).toMatch(/^int1_[a-f0-9]{56}$/);
        expect(mocks.create.mock.calls[1][0].idempotencyKey).toBe(mocks.create.mock.calls[0][0].idempotencyKey);
        expect(mocks.lead).toHaveBeenCalledTimes(1);
        expect(JSON.stringify(mocks.notify.mock.calls)).toContain('BK-NEW');
        expect(JSON.stringify(mocks.notify.mock.calls)).not.toContain('BK-OLD');
    });
    it('rejects invalid or past preferred time before CRM activity', async () => {
        for (const scheduledAt of ['not-a-date', '2020-01-01T00:00:00Z', '2099-02-30T10:00:00Z', '2099-01-01T10:00', '2099-01-01']) {
            await expect(createBookingFromForm(form({ scheduledAt }))).rejects.toThrow(/future/i);
        }
        expect(mocks.lead).not.toHaveBeenCalled();
    });
    it('rescheduling a pending request stays pending and sends request acknowledgement', async () => {
        const existing = stored();
        mocks.getById.mockResolvedValue(existing);
        const next = new Date(Date.now() + 5 * 86400000);
        expect(await rescheduleBooking('booking-1', next, 'Change preferred time')).toBe('requested');
        expect(mocks.update).toHaveBeenCalledWith('booking-1', existing.scheduledAt, undefined, expect.objectContaining({ status: 'requested', scheduledAt: next, meetingLink: '' }), 'requested', undefined, undefined);
        expect(mocks.notify).toHaveBeenCalledWith(expect.objectContaining({ event: 'booking.requested', body: expect.stringContaining('awaits confirmation') }));
    });
    it('student changes to an existing confirmed session return to requested, clear old links and queued notices', async () => {
        const existing = stored({ status: 'confirmed', user: 'owner', reservationRevision: 'a'.repeat(32), meetingLink: 'https://meet.google.com/old' });
        mocks.getById.mockResolvedValue(existing);
        const next = new Date(Date.now() + 5 * 86400000);
        expect(await rescheduleBooking('booking-1', next, undefined, 'owner', bookingActionRevision(existing as Parameters<typeof bookingActionRevision>[0]))).toBe('requested');
        expect(mocks.update).toHaveBeenCalledWith('booking-1', existing.scheduledAt, 'owner', expect.objectContaining({ status: 'requested', scheduledAt: next, meetingLink: '' }), 'confirmed', 'a'.repeat(32), { updatedAt: undefined });
        expect(mocks.cancelNotices).toHaveBeenCalledWith('booking-1', 'a'.repeat(32));
        expect(mocks.notify.mock.calls.map(([v]) => v.event)).toEqual(['booking.requested', 'booking.requested']);
    });
});

describe('unreserved request recovery and stale owner snapshot', () => {
    function snapshot(row: ReturnType<typeof stored>) { return bookingActionRevision(row as Parameters<typeof bookingActionRevision>[0]); }
    it('allows the owning student to update an expired preferred time and cancel an unscheduled request without creating a new lead', async () => {
        const expired = stored({ user: 'owner', scheduledAt: new Date('2020-01-01'), updatedAt: new Date('2020-01-02') });
        mocks.getById.mockResolvedValue(expired);
        mocks.update.mockResolvedValue(expired);
        const next = new Date(Date.now() + 86_400_000);
        expect(await rescheduleBooking('booking-1', next, undefined, 'owner', snapshot(expired))).toBe('requested');
        expect(mocks.update).toHaveBeenCalledWith('booking-1', expired.scheduledAt, 'owner', expect.objectContaining({ status: 'requested', scheduledAt: next }), 'requested', undefined, { updatedAt: expect.any(Date) });
        expect(mocks.notify.mock.calls[0][0].body).toContain('previous preferred time');
        expect(mocks.notify.mock.calls[0][0].body).not.toContain('previous appointment');
        const unscheduled = stored({ user: 'owner', scheduledAt: undefined });
        mocks.getById.mockResolvedValue(unscheduled);
        mocks.update.mockResolvedValue(unscheduled);
        await cancelBooking('booking-1', 'No longer needed', 'owner', snapshot(unscheduled));
        expect(mocks.update).toHaveBeenLastCalledWith('booking-1', undefined, 'owner', { status: 'cancelled', cancellationReason: 'No longer needed' }, 'requested', undefined, { updatedAt: undefined });
        expect(mocks.lead).not.toHaveBeenCalled();
    });
    it('rejects old/missing owner revision, foreign owner and a concurrent CAS loss without notifying', async () => {
        const prior = stored({ user: 'owner', status: 'requested' });
        const reconfirmed = stored({ user: 'owner', status: 'confirmed', reservationRevision: 'new-reservation' });
        mocks.getById.mockResolvedValue(reconfirmed);
        await expect(cancelBooking('booking-1', 'Cannot attend', 'owner', snapshot(prior))).rejects.toThrow('Refresh booking details');
        await expect(cancelBooking('booking-1', 'Cannot attend', 'other', snapshot(reconfirmed))).rejects.toThrow('Booking not found');
        await expect(cancelBooking('booking-1', 'Cannot attend', 'owner')).rejects.toThrow('Refresh booking details');
        expect(mocks.update).not.toHaveBeenCalled();
        mocks.update.mockResolvedValueOnce(null);
        await expect(cancelBooking('booking-1', 'Cannot attend', 'owner', snapshot(reconfirmed))).rejects.toThrow('Refresh booking details');
        expect(mocks.notify).not.toHaveBeenCalled();
        expect(mocks.cancelNotices).not.toHaveBeenCalled();
    });
    it('projects owner history to display fields and opaque action revision without exposing operations data', async () => {
        const row = stored({ user: 'owner', status: 'confirmed', reservationRevision: 'SECRET_REVISION', internalNotes: 'STAFF_SECRET', lead: 'LEAD_SECRET', feedback: { rating: 4, comment: 'PRIVATE_FEEDBACK' } });
        mocks.listOwner.mockResolvedValue([row]);
        const [view] = await getBookingsForUser('owner');
        expect(view.actionRevision).toBe(snapshot(row));
        expect(view).toMatchObject({ feedback: { rating: 4 }, reference: 'BK-001' });
        expect(JSON.stringify(view)).not.toMatch(/SECRET_REVISION|STAFF_SECRET|LEAD_SECRET|PRIVATE_FEEDBACK|9876543210/);
    });
});

describe('recorded meeting links', () => {
    it('requires an actionable status and non-placeholder credential-free HTTPS', () => {
        for (const link of ['https://meet.example.org/a', 'https://example.com/a', 'javascript:alert(1)', 'http://meet.google.com/a', 'https://user:pass@meet.google.com/a', 'https://localhost/a', 'https://meet.example.org./a']) {
            expect(safeRecordedMeetingLink('confirmed', link)).toBeUndefined();
        }
        for (const status of ['requested','cancelled','no_show','completed']) {
            expect(safeRecordedMeetingLink(status, 'https://meet.google.com/a')).toBeUndefined();
        }
        expect(safeRecordedMeetingLink('rescheduled', 'https://meet.google.com/a')).toBe('https://meet.google.com/a');
    });
});
