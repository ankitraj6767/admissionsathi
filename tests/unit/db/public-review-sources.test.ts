import { expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { DEMO_REVIEW_TEMPLATES } from '@/config/demo-reviews';

const calls = vi.hoisted(() => ({
    paginate: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    findLean: vi.fn().mockResolvedValue([]),
    aggregateLean: vi.fn().mockResolvedValue([]),
    aggregate: vi.fn((..._args: unknown[]) => ({ exec: async () => [] })),
    updateOne: vi.fn((..._args: unknown[]) => ({ exec: async () => ({ modifiedCount: 0 }) })),
}));

vi.mock('@/db/connect', () => ({ connectToDatabase: async () => undefined }));
vi.mock('@/db/models/content.model', () => ({
    Article: {}, FAQ: {}, NewsPost: {}, Resource: {},
    Review: { aggregate: calls.aggregate, updateOne: calls.updateOne },
}));
vi.mock('@/db/repositories/base.repository', () => ({
    aggregateLean: calls.aggregateLean, countDocs: vi.fn(), findLean: calls.findLean,
    findOneLean: vi.fn(), listSlugRows: vi.fn(), paginate: calls.paginate,
}));

import {
    aggregateApprovedReviews, aggregateCollegeRating, incrementReviewHelpful, listApprovedReviews,
    listCollegeReviews, listRecentApprovedReviews, listReviewedColleges,
} from '@/db/repositories/content.repository';

it('applies exact seed fingerprints at the database before page limits, counts, ratings or helpful writes', async () => {
    const college = String(new Types.ObjectId());
    await listCollegeReviews(college, { page: 2, pageSize: 3 });
    await listRecentApprovedReviews(4);
    await listApprovedReviews({ collegeSlug: 'fictional', minRating: 4, page: 2 });
    await aggregateApprovedReviews();
    await aggregateCollegeRating(college);
    await listReviewedColleges();
    await incrementReviewHelpful(college);

    const exclusions = DEMO_REVIEW_TEMPLATES.map(({ authorName, title, text, rating }) => ({
        authorName, title, reviewText: text, 'ratings.overall': rating, user: null, email: null,
    }));
    const visibility = { moderationStatus: 'approved', isDeleted: { $ne: true }, $nor: exclusions };
    const [[, collegeQuery], [, hubQuery]] = calls.paginate.mock.calls;
    expect(collegeQuery).toMatchObject({ filter: { ...visibility, college }, page: 2, pageSize: 3 });
    expect(hubQuery.filter).toEqual({ ...visibility, collegeSlug: 'fictional', 'ratings.overall': { $gte: 4 } });
    expect(calls.findLean.mock.calls[0][1]).toEqual(visibility);
    expect(calls.aggregateLean.mock.calls.map(([, pipeline]) => pipeline[0])).toEqual([
        { $match: visibility }, { $match: visibility },
    ]);
    expect((calls.aggregate.mock.calls[0][0] as unknown[])[0]).toEqual({
        $match: { ...visibility, college: new Types.ObjectId(college) },
    });
    expect(calls.updateOne.mock.calls[0][0]).toEqual({ ...visibility, _id: college });
});
