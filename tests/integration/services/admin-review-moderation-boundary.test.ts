import { describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { College } from '@/db/models/college.model';
import { Review } from '@/db/models/content.model';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { createResourceDoc, updateResourceDoc, deleteResourceDoc, restoreResourceDoc } from '@/services/admin/crud.service';
import { moderateReview } from '@/services/review.service';

const actor = { id: new Types.ObjectId().toHexString(), roles: ['content_manager'], name: 'Fixture moderator', email: 'fixture@example.invalid', permissions: ['review.moderate'] };
describe('review moderation actual local Mongo integrity', () => {
    it('blocks generic tampering/removal and dedicated approvals/hides preserve authored fields, update moderator metadata and recompute ratings', async () => {
        const collegeId = new Types.ObjectId();
        await College.collection.insertOne({ _id: collegeId, name: 'Fixture campus', slug: 'fixture-campus', status: 'published', isDeleted: false, rating: { count: 0, overall: 0 } });
        const original = { college: collegeId, collegeName: 'Fixture campus', collegeSlug: 'fixture-campus', authorName: 'Anonymous reviewer', isAnonymous: true,
            title: 'Original student review', reviewText: 'A detailed original student review with enough context for the moderation fixture.', ratings: { overall: 4, placement: 4, faculty: 4, infrastructure: 4, campusLife: 4, valueForMoney: 4 }, moderationStatus: 'pending' };
        const review = await Review.create(original);
        const id = String(review._id), resource = ADMIN_RESOURCES.reviews;
        await expect(createResourceDoc(resource, { title: 'Forged', moderationStatus: 'approved' }, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        await expect(updateResourceDoc(resource, id, { title: 'Forged', isAnonymous: false, 'ratings.overall': 5, moderationStatus: 'approved' }, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        await expect(deleteResourceDoc(resource, id, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        await expect(restoreResourceDoc(resource, id, actor)).rejects.toMatchObject({ code: 'CONFLICT' });
        expect(await Review.countDocuments({ college: collegeId })).toBe(1);
        expect((await Review.findById(id).lean())).toMatchObject({ title: original.title, isAnonymous: true, moderationStatus: 'pending', ratings: original.ratings, isDeleted: false });
        expect((await College.findById(collegeId).lean())?.rating?.count).toBe(0);
        await moderateReview({ id, moderationStatus: 'approved', moderationNote: 'Reviewed', isFeatured: true, moderatorId: actor.id });
        expect((await Review.findById(id).lean())).toMatchObject({ title: original.title, reviewText: original.reviewText, ratings: original.ratings, authorName: original.authorName,
            isAnonymous: true, moderationStatus: 'approved', isFeatured: true, moderatedBy: new Types.ObjectId(actor.id), moderatedAt: expect.any(Date) });
        expect((await College.findById(collegeId).lean())?.rating).toMatchObject({ overall: 4, count: 1 });
        await moderateReview({ id, moderationStatus: 'hidden', moderationNote: 'Hidden by moderation', moderatorId: actor.id });
        expect((await Review.findById(id).lean())).toMatchObject({ title: original.title, reviewText: original.reviewText, ratings: original.ratings, isDeleted: false, moderationStatus: 'hidden', isFeatured: false });
        expect((await College.findById(collegeId).lean())?.rating).toMatchObject({ overall: 0, count: 0 });
    });
});
