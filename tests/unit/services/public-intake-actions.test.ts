import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ actor: vi.fn(), guard: vi.fn(), lead: vi.fn(), contact: vi.fn(), notify: vi.fn(), audit: vi.fn(), fingerprint: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mock.actor }));
vi.mock('@/lib/public-intake-guard', () => ({ guardPublicIntake: mock.guard }));
vi.mock('@/services/lead.service', () => ({ createLeadFromForm: mock.lead }));
vi.mock('@/services/finance.service', () => ({ saveLoanCalculation: vi.fn() }));
vi.mock('@/actions/newsletter.actions', () => ({ requestNewsletterOptInAction: vi.fn() }));
vi.mock('@/db/repositories/contact.repository', () => ({ createContactSubmission: mock.contact }));
vi.mock('@/services/notification.service', () => ({ queueNotification: mock.notify }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mock.audit }));
vi.mock('@/services/settings.service', () => ({ getSettings: vi.fn().mockResolvedValue({}), readString: () => '' }));
vi.mock('@/lib/rate-limit', () => ({ clientFingerprint: mock.fingerprint }));
import { submitLeadAction } from '@/actions/lead.actions';
import { submitLoanEnquiryAction } from '@/actions/finance.actions';
import { submitContactAction } from '@/actions/contact.actions';

const base = { name: 'Student', phone: '9876543210', email: 'student@example.com', consent: true, idempotencyKey: 'form-token-123' };
beforeEach(() => {
    vi.clearAllMocks();
    mock.actor.mockResolvedValue(null);
    mock.guard.mockResolvedValue({ success: true });
    mock.lead.mockResolvedValue({ lead: { reference: 'AS261234567' } });
    mock.contact.mockResolvedValue('internal-id');
    mock.fingerprint.mockResolvedValue({ ipHash: 'ip-hash' });
    mock.notify.mockResolvedValue(undefined);
    mock.audit.mockResolvedValue(undefined);
});
describe('public enquiry boundaries', () => {
    it('blocks fake admin, newsletter and predictor attribution on generic public lead, preserves normal enquiry', async () => {
        for (const source of ['admin_manual', 'newsletter', 'predictor_submission']) {
            expect(await submitLeadAction({ ...base, source })).toMatchObject({ ok: false, code: 'VALIDATION' });
        }
        expect(mock.lead).not.toHaveBeenCalled();
        expect(await submitLeadAction({ ...base, source: 'college_enquiry', utm: { referrer: 'https://example.test/private?token=SECRET', term: 'PRIVATE' } })).toMatchObject({ ok: true });
        expect(mock.lead.mock.lastCall?.[0].utm).toEqual({ referrer: 'https://example.test' });
        expect(mock.guard).toHaveBeenCalledWith('lead', base.phone, undefined);
    });
    it('throttles loan enquiry before storage, and passes a distinct purpose only for authorized normal intake', async () => {
        mock.guard.mockResolvedValueOnce({ success: false });
        expect(await submitLoanEnquiryAction(base)).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
        expect(mock.lead).not.toHaveBeenCalled();
        expect(await submitLoanEnquiryAction(base)).toMatchObject({ ok: true, data: { reference: 'AS261234567' } });
        expect(mock.guard).toHaveBeenCalledWith('loan', base.phone, undefined);
        expect(mock.lead).toHaveBeenCalledWith(expect.objectContaining({ source: 'loan_enquiry' }), { scope: 'loan' });
    });
    it('applies bounded contact quota before creating contact records or notifications', async () => {
        mock.guard.mockResolvedValueOnce({ success: false, retryAfterSeconds: 60 });
        const result = await submitContactAction({ name: 'Student', email: base.email, phone: base.phone, subject: 'admission_help', consent: true, message: 'A question about this admission course' });
        expect(result).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
        expect(mock.guard).toHaveBeenCalledWith('contact', base.email, undefined);
        expect(mock.contact).not.toHaveBeenCalled();
        expect(mock.notify).not.toHaveBeenCalled();
    });
});
