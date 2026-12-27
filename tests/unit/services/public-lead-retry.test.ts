import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LeadFormInput } from '@/schemas/lead.schema';

const mocks = vi.hoisted(() => ({
    find: vi.fn(), create: vi.fn(), reference: vi.fn(), recent: vi.fn(), activity: vi.fn(),
    settings: vi.fn(), autoAssign: vi.fn(), fingerprint: vi.fn(), assign: vi.fn(), load: vi.fn(), notify: vi.fn(), audit: vi.fn(), info: vi.fn(), warn: vi.fn(),
}));
vi.mock('@/db/repositories/lead.repository', () => ({ findLeadByIdempotencyKey: mocks.find, createLead: mocks.create, generateLeadReference: mocks.reference,
    findRecentDuplicate: mocks.recent, addLeadActivity: mocks.activity, normalizePhone: (phone: string) => phone.replace(/\D/g, '').slice(-10) }));
vi.mock('@/db/repositories/college.repository', () => ({ findCollegeNameBySlug: vi.fn().mockResolvedValue(null) }));
vi.mock('@/db/repositories/course.repository', () => ({ findCourseBySlugOrId: vi.fn().mockResolvedValue(null) }));
vi.mock('@/db/repositories/exam.repository', () => ({ findExamNameBySlug: vi.fn().mockResolvedValue(null) }));
vi.mock('@/db/repositories/geo.repository', () => ({ findCityNameById: vi.fn().mockResolvedValue(null), findStateNameById: vi.fn().mockResolvedValue(null) }));
vi.mock('@/db/repositories/counsellor.repository', () => ({ pickCounsellorForAssignment: mocks.assign, incrementCounsellorLoad: mocks.load }));
vi.mock('@/services/settings.service', () => ({ getSettings: mocks.settings, readLeadAutoAssignmentEnabled: mocks.autoAssign, readString: (_s: unknown, _k: string, fallback: string) => fallback }));
vi.mock('@/services/notification.service', () => ({ queueNotification: mocks.notify }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('@/lib/rate-limit', () => ({ clientFingerprint: mocks.fingerprint }));
vi.mock('@/lib/logger', () => ({ logger: { info: mocks.info, warn: mocks.warn } }));
import { createLeadFromForm } from '@/services/lead.service';
import { scopedIntakeRetryKey } from '@/lib/public-intake-guard';

const owner = '507f1f77bcf86cd799439011';
const form = (overrides: Partial<LeadFormInput & { userId?: string; predictionSessionId?: string }> = {}) => ({
    name: 'Student', phone: '9876543210', email: 'student@example.com', consent: true, source: 'homepage_counselling_form' as const, idempotencyKey: 'browser-private-key',
    ...overrides,
});
const row = (extra: Record<string, unknown> = {}) => ({ _id: 'lead-1', reference: 'AS261200002', phoneNormalized: '9876543210', email: 'student@example.com', source: 'homepage_counselling_form', ...extra });
beforeEach(() => {
    vi.resetAllMocks();
    mocks.find.mockResolvedValue(null);
    mocks.settings.mockResolvedValue({});
    mocks.autoAssign.mockResolvedValue(true);
    mocks.fingerprint.mockResolvedValue({ ipHash: 'iphash', userAgent: 'fixture' });
    mocks.assign.mockResolvedValue(null);
    mocks.recent.mockResolvedValue(null);
    mocks.activity.mockResolvedValue(undefined);
    mocks.notify.mockResolvedValue(undefined);
    mocks.audit.mockResolvedValue(undefined);
    mocks.load.mockResolvedValue(undefined);
    mocks.reference.mockResolvedValue('AS261200002');
    mocks.create.mockImplementation(async data => ({ _id: 'lead-1', ...data }));
});
describe('lead intake retries', () => {
    it('hashes retry key, confirms actual persisted reference, and retries reference collisions without duplicate activities', async () => {
        mocks.reference.mockResolvedValueOnce('AS261200001').mockResolvedValueOnce('AS261200002');
        mocks.create.mockRejectedValueOnce({ code: 11000 });
        const result = await createLeadFromForm(form({ utm: { referrer: 'https://example.test/private?token=SECRET', term: 'PRIVATE' } }));
        expect(result.lead.reference).toBe('AS261200002');
        expect(mocks.create).toHaveBeenCalledTimes(2);
        const [first, second] = mocks.create.mock.calls.map(([payload]) => payload);
        expect(first.idempotencyKey).toBe(second.idempotencyKey);
        expect(first.idempotencyKey).toBe(scopedIntakeRetryKey('lead:public:homepage_counselling_form', form().idempotencyKey));
        expect(first.idempotencyKey).not.toContain(form().idempotencyKey);
        expect(second.utm).toEqual({ referrer: 'https://example.test' });
        expect(mocks.activity).toHaveBeenCalledTimes(1);
        expect(JSON.stringify(mocks.notify.mock.calls)).toContain('AS261200002');
        expect(JSON.stringify(mocks.notify.mock.calls)).not.toContain('AS261200001');
        expect(JSON.stringify(mocks.info.mock.calls)).not.toContain('AS261200002');
    });
    it('replays concurrent winning record without writing side effects again and keeps exact owner scope', async () => {
        mocks.find.mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValueOnce(row({ user: owner }));
        mocks.create.mockRejectedValueOnce({ code: 11000 });
        expect((await createLeadFromForm(form({ userId: owner }))).lead.reference).toBe('AS261200002');
        expect(mocks.create).toHaveBeenCalledTimes(1);
        expect(mocks.activity).not.toHaveBeenCalled();
        expect(mocks.notify).not.toHaveBeenCalled();
    });
    it('honors exact legacy owner/contact/source, rejects foreign contact or route, without disclosing receipt', async () => {
        mocks.find.mockResolvedValueOnce(null).mockResolvedValueOnce(row({ user: owner }));
        expect((await createLeadFromForm(form({ userId: owner }))).lead.reference).toBe('AS261200002');
        mocks.find.mockResolvedValue(row({ user: owner }));
        await expect(createLeadFromForm(form({ userId: '507f1f77bcf86cd799439012' }))).rejects.toThrow('Unable to reuse');
        await expect(createLeadFromForm(form({ userId: owner, email: 'other@example.com' }))).rejects.toThrow('Unable to reuse');
        await expect(createLeadFromForm(form({ userId: owner, source: 'college_enquiry' }))).rejects.toThrow('Unable to reuse');
        expect(mocks.create).not.toHaveBeenCalled();
    });
    it('does not replay a withdrawn owner loan guidance enquiry as a new or open receipt', async () => {
        mocks.find.mockResolvedValue(row({ user: owner, source: 'loan_enquiry', ownerWithdrawnAt: new Date() }));
        await expect(createLeadFromForm(form({ userId: owner, source: 'loan_enquiry' }), { scope: 'loan' })).rejects.toThrow('was withdrawn');
        await expect(createLeadFromForm(form({ userId: '507f1f77bcf86cd799439012', source: 'loan_enquiry' }), { scope: 'loan' })).rejects.toThrow('Unable to reuse');
        expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.notify).not.toHaveBeenCalled();
    });

    it('preserves the independently bound predictor capture key and rejects forged source/session combinations', async () => {
        const captureKey = 'pred1_' + 'a'.repeat(48);
        const predictionSessionId = '507f1f77bcf86cd799439013';
        await createLeadFromForm(form({ source: 'predictor_submission', predictionSessionId, idempotencyKey: captureKey }));
        expect(mocks.create.mock.lastCall?.[0].idempotencyKey).toBe(captureKey);
        expect(String(mocks.create.mock.lastCall?.[0].predictionSession)).toBe(predictionSessionId);
        await expect(createLeadFromForm(form({ predictionSessionId, idempotencyKey: captureKey }))).rejects.toThrow('Unable to reuse');
    });
    it('honors private false even when public cached settings say true; preserves unassigned receipt and side effects', async () => {
        mocks.settings.mockResolvedValue({ 'features.leadAutoAssign': true });
        mocks.autoAssign.mockResolvedValue(false);
        const result = await createLeadFromForm(form());
        expect(result.assignedCounsellorName).toBeUndefined();
        expect(mocks.assign).not.toHaveBeenCalled();
        expect(mocks.load).not.toHaveBeenCalled();
        expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ assignedTo: undefined, assignedToName: undefined }));
        expect(mocks.activity).toHaveBeenCalledTimes(1);
        expect(mocks.notify).toHaveBeenCalledTimes(3);
    });
    it('honors private true even when the public setting says false, then performs existing assignment effects', async () => {
        mocks.settings.mockResolvedValue({ 'features.leadAutoAssign': false });
        mocks.assign.mockResolvedValue({ _id: '507f1f77bcf86cd799439015', name: 'Synthetic counsellor' });
        const result = await createLeadFromForm(form());
        expect(result.assignedCounsellorName).toBe('Synthetic counsellor');
        expect(mocks.assign).toHaveBeenCalledTimes(1);
        expect(mocks.load).toHaveBeenCalledExactlyOnceWith('507f1f77bcf86cd799439015', 1);
        expect(mocks.activity).toHaveBeenCalledTimes(2);
    });
    it('does not query operational policy or assignment options on an existing replay', async () => {
        mocks.find.mockResolvedValueOnce(row());
        await createLeadFromForm(form());
        expect(mocks.autoAssign).not.toHaveBeenCalled();
        expect(mocks.assign).not.toHaveBeenCalled();
    });
    it('returns durable receipt even when an ancillary timeline write fails, with sanitized warning', async () => {
        mocks.activity.mockRejectedValue(new Error('PRIVATE_NAME_9876543210'));
        expect((await createLeadFromForm(form())).lead.reference).toBe('AS261200002');
        expect(mocks.warn).toHaveBeenCalledWith('lead.timeline_failed');
        expect(JSON.stringify(mocks.warn.mock.calls)).not.toContain('PRIVATE');
    });
});
