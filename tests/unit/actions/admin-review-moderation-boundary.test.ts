import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ require: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), read: vi.fn(), audit: vi.fn(),
    findReview: vi.fn(), college: vi.fn(), moderation: vi.fn(), lease: vi.fn(), release: vi.fn(), aggregate: vi.fn(), rating: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requirePermission: mocks.require, getCurrentActor: vi.fn() }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), updateTag: vi.fn(), unstable_cache: <T>(fn: T) => fn }));
vi.mock('@/db/repositories/admin.repository', async (load) => ({
    ...(await load<Record<string, unknown>>()), findAdminDocById: mocks.read, createAdminDoc: mocks.create, setAdminDocValues: mocks.update, deleteAdminDoc: mocks.remove,
}));
vi.mock('@/db/repositories/content.repository', async (load) => ({
    ...(await load<Record<string, unknown>>()), findReviewById: mocks.findReview, updateReviewModeration: mocks.moderation, aggregateCollegeRating: mocks.aggregate,
}));
vi.mock('@/db/repositories/college.repository', () => ({ findCollegeIdentity: mocks.college, setCollegeRating: mocks.rating }));
vi.mock('@/db/repositories/review-guard.repository', () => ({ acquireReviewGuard: mocks.lease, releaseReviewGuard: mocks.release, extendReviewGuard: vi.fn() }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('@/lib/counselling/appointment-dispatch-after', () => ({ scheduleAppointmentConfirmationDispatch: vi.fn() }));
import { createResourceAction, updateResourceAction, deleteResourceAction, restoreResourceAction, bulkStatusAction } from '@/actions/admin/crud.actions';
import { moderateReviewAction } from '@/actions/review.actions';
import { AuthorizationError } from '@/lib/auth/rbac';

const id = '507f1f77bcf86cd799439011', collegeId = '507f1f77bcf86cd799439012';
const actor = { id, name: 'Moderator', email: 'staff@example.invalid', roles: ['content_manager'], permissions: ['review.moderate'] };
const review = { _id: id, college: collegeId, collegeSlug: 'campus', title: 'Original submission', moderationStatus: 'pending', ratings: { overall: 4 }, updatedAt: new Date('2026-12-25T12:00:00Z') };
const genericValues = { title: 'Forged headline', reviewText: 'Forged authored content', authorName: 'Different author', isAnonymous: false, 'ratings.overall': 5, moderationStatus: 'approved' };
beforeEach(() => {
    mocks.require.mockResolvedValue(actor);
    mocks.findReview.mockResolvedValue(review);
    mocks.college.mockResolvedValue({ _id: collegeId });
    mocks.lease.mockResolvedValue({ fixture: true });
    mocks.moderation.mockResolvedValue(true);
    mocks.aggregate.mockResolvedValue({ overall: 4, placement: 4, faculty: 4, infrastructure: 4, campusLife: 4, valueForMoney: 4, count: 1 });
});
describe('review mutation HTTP/server-action boundaries', () => {
    it('denies generic write operations even for moderator, with no audit or mutation', async () => {
        for (const operation of [
            () => createResourceAction('reviews', genericValues),
            () => updateResourceAction('reviews', id, genericValues),
            () => deleteResourceAction('reviews', id),
            () => restoreResourceAction('reviews', id),
            () => bulkStatusAction('reviews', { ids: [id], status: 'approved' }),
        ]) expect(await operation()).toMatchObject({ ok: false, code: 'CONFLICT' });
        expect(mocks.read).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled();
        expect(mocks.update).not.toHaveBeenCalled(); expect(mocks.remove).not.toHaveBeenCalled();
        expect(mocks.audit).not.toHaveBeenCalled(); expect(mocks.moderation).not.toHaveBeenCalled(); expect(mocks.rating).not.toHaveBeenCalled();
    });
    it('requires original moderation permission before review reads', async () => {
        mocks.require.mockRejectedValueOnce(new AuthorizationError());
        expect(await moderateReviewAction({ id, moderationStatus: 'approved' })).toMatchObject({ ok: false, code: 'FORBIDDEN' });
        expect(mocks.require).toHaveBeenCalledWith('review.moderate');
        expect(mocks.findReview).not.toHaveBeenCalled(); expect(mocks.moderation).not.toHaveBeenCalled();
    });
    it('legitimate approval uses lease, validates public institution/rating, updates only moderator fields and recomputes college aggregate', async () => {
        expect(await moderateReviewAction({ id, moderationStatus: 'approved', moderationNote: 'Reviewed', isFeatured: true, title: 'tampered', authorName: 'tampered', ratings: { overall: 5 } })).toMatchObject({ ok: true });
        expect(mocks.lease).toHaveBeenCalled();
        expect(mocks.college).toHaveBeenCalledWith(collegeId);
        const update = mocks.moderation.mock.calls[0][1];
        expect(update).toEqual({ moderationStatus: 'approved', moderationNote: 'Reviewed', moderatedBy: id, moderatedAt: expect.any(Date), isFeatured: true });
        expect(mocks.moderation.mock.calls[0][2]).toEqual({ status: 'pending', updatedAt: review.updatedAt });
        expect(mocks.rating).toHaveBeenCalledWith(collegeId, expect.objectContaining({ overall: 4, count: 1 }));
        expect(mocks.release).toHaveBeenCalled();
        expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ action: 'review.moderate' }));
    });
    it('hiding removes featured status and recomputes zero if no approved reviews remain', async () => {
        mocks.findReview.mockResolvedValue({ ...review, moderationStatus: 'approved' });
        mocks.aggregate.mockResolvedValue(null);
        expect(await moderateReviewAction({ id, moderationStatus: 'hidden' })).toMatchObject({ ok: true });
        expect(mocks.moderation).toHaveBeenCalledWith(id, expect.objectContaining({ moderationStatus: 'hidden', isFeatured: false, moderatedBy: id }), expect.anything());
        expect(mocks.rating).toHaveBeenCalledWith(collegeId, expect.objectContaining({ overall: 0, count: 0 }));
        expect(mocks.remove).not.toHaveBeenCalled();
    });
    it('rejects approval for unavailable institution or invalid rating, and stale moderation never overwrites aggregate', async () => {
        mocks.college.mockResolvedValueOnce(null);
        expect(await moderateReviewAction({ id, moderationStatus: 'approved' })).toMatchObject({ ok: false, code: 'CONFLICT' });
        expect(mocks.moderation).not.toHaveBeenCalled();
        mocks.findReview.mockResolvedValue({ ...review, ratings: { overall: 0 } });
        expect(await moderateReviewAction({ id, moderationStatus: 'approved' })).toMatchObject({ ok: false, code: 'CONFLICT' });
        expect(mocks.moderation).not.toHaveBeenCalled();
        mocks.findReview.mockResolvedValue(review);
        mocks.moderation.mockResolvedValueOnce(false);
        expect(await moderateReviewAction({ id, moderationStatus: 'approved' })).toMatchObject({ ok: false, code: 'CONFLICT' });
        expect(mocks.rating).not.toHaveBeenCalled();
    });
});
