import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ college: vi.fn(), duplicate: vi.fn(), create: vi.fn(), acquire: vi.fn(), extend: vi.fn(), release: vi.fn(), findReview: vi.fn(), update: vi.fn(), aggregate: vi.fn(), setRating: vi.fn() }));
vi.mock('@/db/repositories/content.repository', () => ({
    aggregateApprovedReviews: vi.fn(), aggregateCollegeRating: mocks.aggregate, createReview: mocks.create, findRecentReviewByIdentity: mocks.duplicate, findReviewById: mocks.findReview, listApprovedReviews: vi.fn(), listReviewedColleges: vi.fn(), updateReviewModeration: mocks.update,
}));
vi.mock('@/db/repositories/college.repository', () => ({ findCollegeIdentity: mocks.college, setCollegeRating: mocks.setRating }));
vi.mock('@/db/repositories/review-guard.repository', () => ({ acquireReviewGuard: mocks.acquire, extendReviewGuard: mocks.extend, releaseReviewGuard: mocks.release }));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: <T,>(value: T) => value }));
vi.mock('@/lib/cache', () => ({ cached: (fn: unknown) => fn, CACHE_TAGS: {}, CACHE_TTL: {} }));
import { submitReview, moderateReview } from '@/services/review.service';
const collegeId = '507f1f77bcf86cd799439011';
const userId = '507f1f77bcf86cd799439012';
const id = '507f1f77bcf86cd799439013';
const input = { collegeId, collegeSlug: 'college', authorName: 'Reviewer', email: 'student@example.com', isAnonymous: false, title: 'College experience review', reviewText: 'This is a sufficiently long description of the reviewer experience at college.', ratings: { overall: 4, placement: 3, faculty: 4, infrastructure: 4, campusLife: 4, valueForMoney: 4 }, consent: true };
const lease = { keys: ['hashed'], leaseId: 'lease' };
const review = { _id: id, college: collegeId, collegeSlug: 'college', moderationStatus: 'approved', updatedAt: new Date(), title: 'Review', ratings: { overall: 4 } };
beforeEach(() => {
    vi.resetAllMocks(); mocks.college.mockResolvedValue({ _id: collegeId, name: 'College', slug: 'college' }); mocks.duplicate.mockResolvedValue(null); mocks.create.mockResolvedValue(id); mocks.acquire.mockResolvedValue(lease); mocks.findReview.mockResolvedValue(review); mocks.update.mockResolvedValue(true); mocks.aggregate.mockResolvedValue(null);
});
describe('review service integrity', () => {
    it('does not mark a login or entered email as verified, suppresses anonymous identifying fields', async () => {
        const data = { ...input, userId, isAnonymous: true, courseName: 'Rare programme', passingYear: 2023 };
        expect(await submitReview(data)).toMatchObject({ status: 'created' });
        expect(mocks.acquire).toHaveBeenCalledWith(expect.arrayContaining([expect.stringMatching(/^[a-f0-9]{64}$/)]));
        expect(mocks.duplicate).toHaveBeenCalledWith(collegeId, input.email, expect.any(Date), userId);
        expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ user: userId, verificationStatus: 'unverified', authorName: 'Anonymous reviewer', courseName: undefined, passingYear: undefined, moderationStatus: 'pending' }));
        expect(mocks.extend).toHaveBeenCalledWith(lease, expect.any(Date));
    });
    it('rejects mismatched slug or denied identity lease before writing', async () => {
        expect(await submitReview({ ...input, collegeSlug: 'different' })).toEqual({ status: 'college_not_found' });
        expect(mocks.acquire).not.toHaveBeenCalled();
        mocks.acquire.mockResolvedValueOnce(null);
        expect(await submitReview(input)).toEqual({ status: 'duplicate' });
        expect(mocks.create).not.toHaveBeenCalled();
    });
    it('legacy rolling duplicate releases lease and never inserts', async () => {
        mocks.duplicate.mockResolvedValue({ _id: id });
        expect(await submitReview(input)).toEqual({ status: 'duplicate' });
        expect(mocks.release).toHaveBeenCalledWith(lease);
        expect(mocks.create).not.toHaveBeenCalled();
    });
    it('serializes moderation and clears feature on nonapproved status; stale writes never recompute ratings', async () => {
        expect(await moderateReview({ id, moderationStatus: 'hidden', moderatorId: userId, isFeatured: true })).toMatchObject({ previousStatus: 'approved' });
        expect(mocks.update).toHaveBeenCalledWith(id, expect.objectContaining({ moderationStatus: 'hidden', isFeatured: false }), { status: 'approved', updatedAt: review.updatedAt });
        expect(mocks.setRating).toHaveBeenCalledWith(collegeId, expect.objectContaining({ count: 0, overall: 0 }));
        expect(mocks.release).toHaveBeenCalledWith(lease);
        mocks.setRating.mockClear(); mocks.update.mockResolvedValue(false);
        await expect(moderateReview({ id, moderationStatus: 'approved', moderatorId: userId })).rejects.toThrow('Review changed');
        expect(mocks.setRating).not.toHaveBeenCalled();
    });
});
