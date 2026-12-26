import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({
    actor: vi.fn(), rate: vi.fn(), withdraw: vi.fn(), list: vi.fn(), cancel: vi.fn(), activity: vi.fn(), revalidate: vi.fn(),
}));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: m.actor }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: m.rate }));
vi.mock('@/db/repositories/loan-enquiry.repository', () => ({ withdrawOwnedLoanEnquiry: m.withdraw, listOwnerLoanEnquiries: m.list }));
vi.mock('@/db/repositories/lead-follow-up-reminder.repository', () => ({ cancelQueuedLeadFollowUpReminders: m.cancel }));
vi.mock('@/db/repositories/lead.repository', () => ({ addLeadActivity: m.activity }));
vi.mock('next/cache', () => ({ revalidatePath: m.revalidate }));
import { withdrawLoanEnquiryAction } from '@/actions/loan-enquiry.actions';
import { getOwnerLoanEnquiryHistory } from '@/services/loan-enquiry-history.service';

const owner = String(new Types.ObjectId()), enquiryId = String(new Types.ObjectId());
const input = { enquiryId, expectedRevision: 'a'.repeat(64) };
const time = new Date('2026-12-26'), prior = new Date('2026-12-20');
beforeEach(() => {
    vi.resetAllMocks(); m.actor.mockResolvedValue({ id: owner }); m.rate.mockResolvedValue({ success: true });
    m.withdraw.mockResolvedValue({ withdrawnAt: time, changed: true, priorFollowUp: prior, priorStatus: 'follow_up' });
    m.cancel.mockResolvedValue(undefined); m.activity.mockResolvedValue(undefined);
});
describe('authenticated owner withdrawal action', () => {
    it('requires live actor, exact ID/revision, no foreign user override, rate limit', async () => {
        m.actor.mockResolvedValueOnce(null);
        expect(await withdrawLoanEnquiryAction(input)).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        expect(await withdrawLoanEnquiryAction({ ...input, userId: owner })).toMatchObject({ ok: false, code: 'VALIDATION' });
        m.rate.mockResolvedValueOnce({ success: false });
        expect(await withdrawLoanEnquiryAction(input)).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
        expect(m.withdraw).not.toHaveBeenCalled();
    });
    it('records first withdrawal once, cancels only exact prior staff followup, keeps no message/provider action', async () => {
        expect(await withdrawLoanEnquiryAction(input)).toMatchObject({ ok: true, data: { withdrawnAt: time.toISOString() } });
        expect(m.withdraw).toHaveBeenCalledExactlyOnceWith(owner, enquiryId, input.expectedRevision);
        expect(m.cancel).toHaveBeenCalledExactlyOnceWith(enquiryId, prior);
        expect(m.activity).toHaveBeenCalledWith(expect.objectContaining({ title: 'Loan guidance enquiry withdrawn by account owner', toValue: 'closed', isInternal: true }));
        m.withdraw.mockResolvedValueOnce({ withdrawnAt: time, changed: false });
        expect(await withdrawLoanEnquiryAction(input)).toMatchObject({ ok: true });
        expect(m.activity).toHaveBeenCalledTimes(1);
        expect(m.cancel).toHaveBeenCalledTimes(1);
    });
    it('preserves truthful persisted success even when ancillary history cancellation is unavailable; conflicts stay generic', async () => {
        m.cancel.mockRejectedValueOnce(new Error('private detail'));
        m.activity.mockRejectedValueOnce(new Error('private detail'));
        expect(await withdrawLoanEnquiryAction(input)).toMatchObject({ ok: true });
        m.withdraw.mockResolvedValueOnce(null);
        expect(await withdrawLoanEnquiryAction(input)).toMatchObject({ ok: false, code: 'CONFLICT' });
    });
    it('shows owner withdrawal distinct from admin closed, while omitting internal IDs and followup data', async () => {
        m.list.mockResolvedValue([
            { _id: enquiryId, reference: 'AS-OWN', status: 'closed', ownerWithdrawnAt: time, updatedAt: time, phone: 'SECRET_PHONE' },
            { _id: 'closed', reference: 'AS-CLOSED', status: 'closed', updatedAt: time },
            { _id: String(new Types.ObjectId()), status: 'new', updatedAt: time, followUpAt: prior, bookings: [] },
            { _id: String(new Types.ObjectId()), status: 'new', updatedAt: time, bookings: ['SECRET_BOOKING'] },
        ]);
        const rows = await getOwnerLoanEnquiryHistory(owner);
        expect(rows.map(row => row.stage.label)).toEqual(['Withdrawn by you', 'Team closed enquiry', 'Enquiry recorded', 'Enquiry recorded']);
        expect(rows[0].withdrawnAt).toBe(time.toISOString());
        expect(rows[2].withdrawalRevision).toMatch(/^[a-f0-9]{64}$/);
        expect(rows[3].withdrawalRevision).toBeUndefined();
        expect(rows[3].withdrawalRequiresSupport).toBe(true);
        expect(JSON.stringify(rows)).not.toMatch(/SECRET_PHONE|SECRET_BOOKING|followUpAt/);
    });
});
