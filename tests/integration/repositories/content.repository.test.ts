import { Types } from 'mongoose';
import { beforeEach, describe, expect, it } from 'vitest';
import { CAT_2026_SAMPLE_PAPER } from '@/config/cat-2026-sample-paper';
import { College } from '@/db/models/college.model';
import { Article, Resource, Review } from '@/db/models/content.model';
import {
    aggregateApprovedReviews,
    countDraftArticles,
    countPendingReviews,
    getResourceBySlug,
    listApprovedReviews,
    listRecentlyUpdatedArticles,
    listReviewedColleges,
    listResources,
    listResourceLinks,
    listCollegeReviewPreviews,
    aggregateCollegeRating,
    listResourcesForExam,
    listResourceSitemapSlugs,
    searchResourcePassages,
} from '@/db/repositories/content.repository';

const COLLEGE_ID = new Types.ObjectId();

async function seedCollege(name: string, slug: string, id = new Types.ObjectId()) {
    return College.create({
        _id: id, name, slug,
        state: new Types.ObjectId(), stateName: 'Maharashtra',
        city: new Types.ObjectId(), cityName: 'Mumbai',
        ownership: 'Government', status: 'published',
    });
}

// Public reviews resolve their current published college identity. Seed it
// before each test (including concurrent review creation in the paging test).
beforeEach(async () => {
    await seedCollege('IIT Bombay', 'iit-bombay', COLLEGE_ID);
});

const RATINGS = {
    overall: 4,
    placement: 4,
    faculty: 4,
    infrastructure: 4,
    campusLife: 4,
    valueForMoney: 4,
};

async function seedReview(overrides: Record<string, unknown> = {}) {
    return Review.create({
        college: COLLEGE_ID,
        collegeName: 'IIT Bombay',
        collegeSlug: 'iit-bombay',
        authorName: 'Riya Sharma',
        email: 'riya@example.com',
        ipHash: 'a1b2c3d4',
        title: 'Great four years on campus',
        reviewText: 'The labs, faculty and placement support were consistently strong all four years.',
        ratings: RATINGS,
        moderationStatus: 'approved',
        ...overrides,
    });
}

async function seedArticle(overrides: Record<string, unknown> = {}) {
    return Article.create({
        title: 'How to pick a branch',
        slug: 'how-to-pick-a-branch',
        contentHtml: '<p>Guidance</p>',
        category: 'admissions',
        status: 'published',
        ...overrides,
    });
}

/** Timestamps are written by Mongoose, so ordering fixtures set them explicitly. */
async function setUpdatedAt(id: Types.ObjectId, updatedAt: Date) {
    await Article.updateOne({ _id: id }, { $set: { updatedAt } }, { timestamps: false }).exec();
}

describe('listApprovedReviews', () => {
    it('returns approved reviews only', async () => {
        await seedReview({ title: 'Approved review headline' });
        await seedReview({ title: 'Pending review headline', moderationStatus: 'pending' });
        await seedReview({ title: 'Rejected review headline', moderationStatus: 'rejected' });
        await seedReview({ title: 'Hidden review headline', moderationStatus: 'hidden' });

        const result = await listApprovedReviews();

        expect(result.items.map((review) => review.title)).toEqual(['Approved review headline']);
    });

    it('never leaks the email or ipHash PII fields', async () => {
        await seedReview();

        const [review] = (await listApprovedReviews()).items;

        expect(review).toBeDefined();
        expect(review).not.toHaveProperty('email');
        expect(review).not.toHaveProperty('ipHash');
    });

    it('excludes soft-deleted reviews', async () => {
        await seedReview();
        await seedReview({ title: 'Deleted review headline', isDeleted: true });

        expect((await listApprovedReviews()).total).toBe(1);
    });

    it('filters by the canonical college slug rather than stale review labels', async () => {
        const trichy = await seedCollege('NIT Trichy', 'nit-trichy');
        await seedReview({ collegeSlug: 'nit-trichy' }); // Wrong denormalised slug on a different college.
        await seedReview({ college: trichy._id, collegeSlug: 'legacy-trichy', collegeName: 'Legacy name' });

        const result = await listApprovedReviews({ collegeSlug: 'nit-trichy' });

        expect(result.total).toBe(1);
        expect(result.items.map((review) => [review.collegeSlug, review.collegeName])).toEqual([['nit-trichy', 'NIT Trichy']]);
        expect((await listApprovedReviews({ collegeSlug: 'legacy-trichy' })).total).toBe(0);
    });

    it('filters by minimum overall rating', async () => {
        await seedReview({ title: 'Low rated review', ratings: { ...RATINGS, overall: 2 } });
        await seedReview({ title: 'High rated review', ratings: { ...RATINGS, overall: 5 } });

        const result = await listApprovedReviews({ minRating: 4 });

        expect(result.items.map((review) => review.title)).toEqual(['High rated review']);
    });

    it('sorts by rating when asked', async () => {
        await seedReview({ title: 'Three star review', ratings: { ...RATINGS, overall: 3 } });
        await seedReview({ title: 'Five star review', ratings: { ...RATINGS, overall: 5 } });

        const result = await listApprovedReviews({ sort: 'rating-high' });

        expect(result.items.map((review) => review.title)).toEqual([
            'Five star review',
            'Three star review',
        ]);
    });

    it('legacy helpful sorting falls back to recent reviews without exposing unverifiable votes', async () => {
        const newer = await seedReview({ title: 'Newer review', helpfulCount: 1 });
        const older = await seedReview({ title: 'Older review', helpfulCount: 42 });
        await Review.collection.updateOne({ _id: newer._id }, { $set: { createdAt: new Date('2026-02-01T00:00:00Z') } });
        await Review.collection.updateOne({ _id: older._id }, { $set: { createdAt: new Date('2026-01-01T00:00:00Z') } });

        const result = await listApprovedReviews({ sort: 'helpful' });

        expect(result.items.map((review) => review.title)).toEqual(['Newer review', 'Older review']);
        expect(result.items.every(review => !('helpfulCount' in review))).toBe(true);
        expect((await Review.findById(older._id).lean())?.helpfulCount).toBe(42);
    });

    it('pages ten reviews at a time by default', async () => {
        await Promise.all(
            Array.from({ length: 12 }, (_, index) => seedReview({ title: `Review number ${index}` })),
        );

        const result = await listApprovedReviews();

        expect(result).toMatchObject({ pageSize: 10, total: 12, hasNext: true, hasPrev: false });
        expect(result.items).toHaveLength(10);
    });
});

describe('aggregateApprovedReviews', () => {
    it('reports zeroes when there are no approved reviews', async () => {
        await seedReview({ moderationStatus: 'pending' });

        const stats = await aggregateApprovedReviews();

        expect(stats.total).toBe(0);
        expect(stats.average).toBe(0);
        expect(stats.distribution.map((bucket) => bucket.count)).toEqual([0, 0, 0, 0, 0]);
    });

    it('averages the overall rating across approved reviews', async () => {
        await seedReview({ ratings: { ...RATINGS, overall: 5 } });
        await seedReview({ ratings: { ...RATINGS, overall: 4 } });

        const stats = await aggregateApprovedReviews();

        expect(stats.total).toBe(2);
        expect(stats.average).toBe(4.5);
    });

    it('buckets reviews into the 1–5 star distribution, highest first', async () => {
        await seedReview({ ratings: { ...RATINGS, overall: 5 } });
        await seedReview({ ratings: { ...RATINGS, overall: 5 } });
        await seedReview({ ratings: { ...RATINGS, overall: 3 } });
        await seedReview({ ratings: { ...RATINGS, overall: 1 } });

        const stats = await aggregateApprovedReviews();

        expect(stats.distribution).toEqual([
            { rating: 5, count: 2 },
            { rating: 4, count: 0 },
            { rating: 3, count: 1 },
            { rating: 2, count: 0 },
            { rating: 1, count: 1 },
        ]);
    });

    it('ignores pending, rejected, hidden and soft-deleted reviews', async () => {
        await seedReview({ ratings: { ...RATINGS, overall: 5 } });
        await seedReview({ moderationStatus: 'pending', ratings: { ...RATINGS, overall: 1 } });
        await seedReview({ moderationStatus: 'rejected', ratings: { ...RATINGS, overall: 1 } });
        await seedReview({ moderationStatus: 'hidden', ratings: { ...RATINGS, overall: 1 } });
        await seedReview({ isDeleted: true, ratings: { ...RATINGS, overall: 1 } });

        const stats = await aggregateApprovedReviews();

        expect(stats).toMatchObject({ total: 1, average: 5 });
    });
});

describe('listReviewedColleges', () => {
    it('lists only colleges that have approved reviews, most reviewed first', async () => {
        await seedReview();
        await seedReview();
        const trichy = await seedCollege('NIT Trichy', 'nit-trichy');
        const vellore = await seedCollege('VIT Vellore', 'vit-vellore');
        await seedReview({ college: trichy._id, collegeSlug: 'legacy-trichy', collegeName: 'Legacy name' });
        await seedReview({
            college: vellore._id,
            collegeSlug: 'vit-vellore',
            collegeName: 'VIT Vellore',
            moderationStatus: 'pending',
        });

        const rows = await listReviewedColleges();

        expect(rows).toEqual([
            { slug: 'iit-bombay', name: 'IIT Bombay', count: 2 },
            { slug: 'nit-trichy', name: 'NIT Trichy', count: 1 },
        ]);
    });

    it('breaks a count tie alphabetically by name', async () => {
        const zeta = await seedCollege('Zeta College', 'zeta-college');
        const alpha = await seedCollege('Alpha College', 'alpha-college');
        await seedReview({ college: zeta._id });
        await seedReview({ college: alpha._id });

        const rows = await listReviewedColleges();

        expect(rows.map((row) => row.name)).toEqual(['Alpha College', 'Zeta College']);
    });

    it('respects the requested limit', async () => {
        await Promise.all(
            Array.from({ length: 4 }, async (_, index) => {
                const college = await seedCollege(`College ${index}`, `college-${index}`);
                return seedReview({ college: college._id });
            }),
        );

        expect(await listReviewedColleges(2)).toHaveLength(2);
    });
});

describe('article counts and recency', () => {
    it('counts draft and in-review articles as pending editorial work', async () => {
        await seedArticle({ slug: 'draft-piece', status: 'draft' });
        await seedArticle({ slug: 'review-piece', status: 'in_review' });
        await seedArticle({ slug: 'live-piece', status: 'published' });
        await seedArticle({ slug: 'archived-piece', status: 'archived' });

        expect(await countDraftArticles()).toBe(2);
    });

    it('counts pending reviews only', async () => {
        await seedReview({ moderationStatus: 'pending' });
        await seedReview({ moderationStatus: 'pending' });
        await seedReview({ moderationStatus: 'approved' });
        await seedReview({ moderationStatus: 'rejected' });

        expect(await countPendingReviews()).toBe(2);
    });

    it('orders recently updated articles newest first', async () => {
        const oldest = await seedArticle({ slug: 'oldest-piece', title: 'Oldest' });
        const middle = await seedArticle({ slug: 'middle-piece', title: 'Middle' });
        const newest = await seedArticle({ slug: 'newest-piece', title: 'Newest' });

        await setUpdatedAt(oldest._id, new Date('2026-01-01T00:00:00.000Z'));
        await setUpdatedAt(middle._id, new Date('2026-02-01T00:00:00.000Z'));
        await setUpdatedAt(newest._id, new Date('2026-03-01T00:00:00.000Z'));

        const rows = await listRecentlyUpdatedArticles();

        expect(rows.map((article) => article.title)).toEqual(['Newest', 'Middle', 'Oldest']);
    });

    it('includes unpublished articles and honours the limit', async () => {
        const draft = await seedArticle({ slug: 'draft-recent', title: 'Draft', status: 'draft' });
        const live = await seedArticle({ slug: 'live-recent', title: 'Live' });

        await setUpdatedAt(draft._id, new Date('2026-04-01T00:00:00.000Z'));
        await setUpdatedAt(live._id, new Date('2026-01-01T00:00:00.000Z'));

        const rows = await listRecentlyUpdatedArticles(1);

        expect(rows.map((article) => article.title)).toEqual(['Draft']);
    });

    it('projects only the admin listing fields', async () => {
        await seedArticle({ contentHtml: '<p>a very long body</p>' });

        const [article] = await listRecentlyUpdatedArticles();

        expect(article?.slug).toBe('how-to-pick-a-branch');
        expect(article?.contentHtml).toBeUndefined();
    });
});

describe('public CAT 2026 sample paper visibility', () => {
    const examId = new Types.ObjectId();
    const seed = { ...CAT_2026_SAMPLE_PAPER, title: 'CAT 2026 sample', relatedExam: examId, status: 'published' };
    const another = {
        ...seed, title: 'CAT 2025 paper', slug: 'cat-2025-question-paper', year: 2025,
        description: 'CAT 2025 editorial fixture',
    };

    it('excludes the sample before pagination, direct reads, search, exam papers and sitemap projection', async () => {
        await Resource.create({ ...seed, isFeatured: true });
        await Resource.create({ ...another, contentHtml: '<p>Full body</p>' });

        const page = await listResources({ q: 'CAT', type: 'previous_year_paper', pageSize: 1 });
        expect(page).toMatchObject({ total: 1, hasNext: false });
        expect(page.items.map((item) => item.slug)).toEqual([another.slug]);
        expect(page.items[0]).not.toHaveProperty('contentHtml');
        expect(await listResourceLinks(seed.type)).toEqual([
            { _id: page.items[0]._id, slug: another.slug, title: another.title },
        ]);
        expect(await getResourceBySlug(seed.slug)).toBeNull();
        expect((await listResourcesForExam(String(examId), seed.type, 1)).map((item) => item.slug))
            .toEqual([another.slug]);
        expect((await searchResourcePassages(['CAT'], 1)).map((item) => item.slug)).toEqual([another.slug]);
        expect((await listResourceSitemapSlugs(1, { type: seed.type })).map((item) => item.slug))
            .toEqual([another.slug]);
    });

    it('preserves a replacement at the same slug when the file is not the seed sample', async () => {
        await Resource.create({ ...seed, title: 'Curated CAT 2026 regression fixture', fileUrl: '/files/curated-cat-2026.pdf' });

        expect(await getResourceBySlug(seed.slug)).toMatchObject({ slug: seed.slug });
        expect((await listResources({ type: seed.type })).items.map((item) => item.slug)).toContain(seed.slug);
        expect((await listResourceSitemapSlugs(1, { type: seed.type })).map((item) => item.slug)).toContain(seed.slug);
    });
});

it('limits the college preview to three approved reviews while the rating counts all four', async () => {
    for (let i = 0; i < 4; i++) await seedReview({ title: 'Published review ' + i });
    await seedReview({ moderationStatus: 'pending', title: 'Pending review' });
    const id = String(COLLEGE_ID);
    const previews = await listCollegeReviewPreviews(id);
    expect(previews).toHaveLength(3);
    for (const preview of previews) {
        expect(preview.title).toMatch(/^Published/);
        expect(preview.ratings).toEqual(RATINGS);
        expect(preview).not.toHaveProperty('email');
        expect(preview).not.toHaveProperty('ipHash');
    }
    expect((await aggregateCollegeRating(id))?.count).toBe(4);
});
