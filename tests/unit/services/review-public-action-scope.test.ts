import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ actor: vi.fn(), rate: vi.fn(), fingerprint: vi.fn(), submit: vi.fn(), audit: vi.fn(), revalidate: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mocks.actor, requirePermission: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ RATE_LIMITS: { reviewCreate: { key: 'review:create', limit: 3, windowSeconds: 3600 } }, rateLimit: mocks.rate, clientFingerprint: mocks.fingerprint }));
vi.mock('@/services/review.service', () => ({ submitReview: mocks.submit, moderateReview: vi.fn() }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidate }));
vi.mock('@/lib/revalidate', () => ({ invalidateTag: vi.fn() }));
vi.mock('@/lib/cache', () => ({ CACHE_TAGS: { reviews: 'reviews', colleges: 'colleges' } }));
import { submitReviewAction } from '@/actions/review.actions';

const owner = { id: '507f1f77bcf86cd799439012', email: 'Owner@example.com' };
const base = {
    collegeId: '507f1f77bcf86cd799439011', collegeSlug: 'college', isAnonymous: true, email: 'owner@example.com',
    title: 'My academic experience', reviewText: 'A sufficiently long first hand description of the classroom experience and facilities.',
    ratings: { overall: 4, placement: 4, faculty: 4, infrastructure: 4, campusLife: 4, valueForMoney: 4 }, consent: true,
};
beforeEach(() => {
    vi.resetAllMocks();
    mocks.actor.mockResolvedValue(null);
    mocks.rate.mockResolvedValue({ success: true });
    mocks.fingerprint.mockResolvedValue({ ipHash: 'private-hash' });
    mocks.submit.mockResolvedValue({ status: 'created', id: 'PRIVATE_REVIEW_ID', collegeName: 'College', collegeSlug: 'college' });
    mocks.audit.mockResolvedValue(undefined);
});
describe('public review account and guest isolation', () => {
    it('returns exactly the same truthful guest receipt for new, duplicate and ignored submissions without exposing review ID', async () => {
        const fresh = await submitReviewAction(base);
        mocks.submit.mockResolvedValueOnce({ status: 'duplicate' });
        const duplicate = await submitReviewAction(base);
        const trap = await submitReviewAction({ ...base, website: 'bot' });
        expect(fresh).toEqual(duplicate);
        expect(fresh).toEqual(trap);
        expect(fresh).toMatchObject({ ok: true, data: { id: 'received' }, message: expect.stringMatching(/If eligible and new/) });
        expect(JSON.stringify(fresh)).not.toContain('PRIVATE_REVIEW_ID');
        expect(mocks.audit).toHaveBeenCalledTimes(1);
        expect(mocks.submit).toHaveBeenCalledTimes(2);
        expect(mocks.submit.mock.calls[0][0]).toMatchObject({ email: base.email, userId: undefined });
        expect(mocks.rate.mock.calls[1][0].key).toBe('review:create');
        expect(JSON.stringify(mocks.rate.mock.calls)).not.toContain(base.email);
    });
    it('rejects signed reviewer claiming another private email; uses live account identity and account-only quota', async () => {
        mocks.actor.mockResolvedValue(owner);
        expect(await submitReviewAction({ ...base, email: 'victim@example.com' })).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mocks.submit).not.toHaveBeenCalled();
        expect(mocks.rate).toHaveBeenCalledTimes(1); // device only before rejecting claim
        mocks.rate.mockClear();
        expect(await submitReviewAction(base)).toMatchObject({ ok: true, data: { id: 'PRIVATE_REVIEW_ID' } });
        expect(mocks.submit).toHaveBeenCalledWith(expect.objectContaining({ email: 'owner@example.com', userId: owner.id }));
        expect(mocks.rate.mock.calls.map(([option]) => option.key)).toEqual(['review:create:device','review:create:account']);
        expect(mocks.rate.mock.calls[1][0].limit).toBe(3);
        expect(JSON.stringify(mocks.rate.mock.calls)).not.toContain(owner.email);
    });
    it('signed duplicate is own account only and makes no new moderation row/audit write', async () => {
        mocks.actor.mockResolvedValue(owner);
        mocks.submit.mockResolvedValueOnce({ status: 'duplicate' });
        const result = await submitReviewAction(base);
        expect(result).toMatchObject({ ok: false, code: 'DUPLICATE', error: expect.stringContaining('No new review') });
        expect(mocks.audit).not.toHaveBeenCalled();
        expect(mocks.revalidate).not.toHaveBeenCalled();
    });
    it('device quota stops all submissions before touching the private account/email rate bucket or store', async () => {
        mocks.rate.mockResolvedValueOnce({ success: false });
        expect(await submitReviewAction(base)).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
        expect(mocks.rate).toHaveBeenCalledTimes(1);
        expect(mocks.submit).not.toHaveBeenCalled();
    });
});
