import { expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { DEMO_REVIEW_TEMPLATES } from '@/config/demo-reviews';

const calls = vi.hoisted(() => ({
    paginate: vi.fn().mockResolvedValue({ items: [], total: 0 }),
    findLean: vi.fn().mockResolvedValue([]),
    findOne: vi.fn(),
    aggregateLean: vi.fn().mockResolvedValue([]),
    aggregate: vi.fn((..._args: unknown[]) => ({ exec: async () => [] })),
    updateOne: vi.fn((..._args: unknown[]) => ({ exec: async () => ({ modifiedCount: 0 }) })),
}));

vi.mock('@/db/connect', () => ({ connectToDatabase: async () => undefined }));
vi.mock('@/db/models/college.model', () => ({ College: { collection: { name: 'colleges' } } }));
vi.mock('@/db/models/content.model', () => ({
    Article: {}, FAQ: {}, NewsPost: {}, Resource: {},
    Review: { aggregate: calls.aggregate, updateOne: calls.updateOne },
}));
vi.mock('@/db/repositories/base.repository', () => ({
    aggregateLean: calls.aggregateLean, countDocs: vi.fn(), findLean: calls.findLean,
    findOneLean: calls.findOne, listSlugRows: vi.fn(), paginate: calls.paginate,
}));

import {
    aggregateApprovedReviews, aggregateCollegeRating, incrementReviewHelpful, listApprovedReviews,
    listCollegeReviews, listRecentApprovedReviews, listReviewedColleges,
} from '@/db/repositories/content.repository';

it('applies exact seed fingerprints at the database before page limits, counts, ratings or helpful writes', async () => {
    const college = String(new Types.ObjectId());
    calls.findOne.mockResolvedValue({ _id: new Types.ObjectId(college) });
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
    const visibility = { moderationStatus: 'approved', isDeleted: { $ne: true }, $nor: exclusions, 'ratings.overall': { $type: 'number', $gte: 1, $lte: 5 } };
    const [[, collegeQuery]] = calls.paginate.mock.calls;
    expect(collegeQuery).toMatchObject({ filter: { ...visibility, college }, page: 2, pageSize: 3 });
    expect(calls.findOne).toHaveBeenCalledWith(expect.anything(), { slug: 'fictional', status: 'published', isDeleted: { $ne: true } }, { projection: { _id: 1 } });
    const pipelines = calls.aggregateLean.mock.calls.map(([, pipeline]) => pipeline as Record<string, unknown>[]);
    expect(pipelines).toHaveLength(4);
    expect(pipelines[0][0]).toEqual({ $match: visibility });
    expect(pipelines[1][0]).toEqual({ $match: { ...visibility, college: new Types.ObjectId(college), 'ratings.overall': { $type: 'number', $gte: 4, $lte: 5 } } });
    for (const pipeline of pipelines) {
        expect(pipeline).toContainEqual({ $lookup: {
            from: 'colleges', localField: 'college', foreignField: '_id', as: 'publicCollege',
            pipeline: [{ $match: { status: 'published', isDeleted: { $ne: true } } }, { $project: { _id: 1, name: 1, slug: 1 } }, { $limit: 1 }],
        } });
        expect(pipeline).toContainEqual({ $match: { 'publicCollege.0': { $exists: true } } });
    }
    expect(pipelines[1].at(-1)).toMatchObject({ $facet: { items: [expect.anything(), { $skip: 10 }, { $limit: 10 }, expect.anything()], totals: [{ $count: 'count' }] } });
    expect((calls.aggregate.mock.calls[0][0] as unknown[])[0]).toEqual({
        $match: { ...visibility, college: new Types.ObjectId(college) },
    });
    expect(calls.updateOne.mock.calls[0][0]).toEqual({ ...visibility, _id: college });
});
