import 'server-only';
import {
    aggregateApprovedReviews,
    aggregateCollegeRating,
    createReview,
    findRecentReviewByIdentity,
    findReviewById,
    listApprovedReviews,
    listReviewedColleges,
    updateReviewModeration,
    type ApprovedReviewFilters,
} from '@/db/repositories/content.repository';
import { findCollegeIdentity, setCollegeRating } from '@/db/repositories/college.repository';
import { toPlain } from '@/db/repositories/base.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import { RATING_FIELDS, reviewFormSchema, type ReviewFormInput } from '@/schemas/review.schema';
import type { ModerationStatus } from '@/config/constants';
import type { FilterGroup } from '@/components/shared/filter-panel';
import { validPublicReviewRating, type PublicReview } from '@/lib/review-privacy';
import { acquireReviewGuard, extendReviewGuard, releaseReviewGuard } from '@/db/repositories/review-guard.repository';
import { reviewIdentityKeys, reviewModerationKey, REVIEW_DUPLICATE_WINDOW_MS } from '@/lib/review-guard-key';
import { ConflictError } from '@/lib/action-helpers';
import { logger } from '@/lib/logger';
import type { Paginated, SortOption } from '@/types/common';

export const REVIEW_SORTS: SortOption[] = [
    { label: 'Most recent', value: 'recent' },
    { label: 'Highest rated', value: 'rating-high' },
];

/** Sub-ratings shown on a review card (overall is rendered separately). */
export const REVIEW_SUB_RATINGS = RATING_FIELDS.filter((field) => field.key !== 'overall');

export interface ReviewsHubSearchParams {
    college?: string;
    rating?: string;
    sort?: string;
    page?: string;
}

/**
 * Normalises untrusted `searchParams` into repository filters.
 * Kept in the service so the page never builds a query itself and cannot leak an
 * unbounded read or an unexpected sort key into Mongo.
 */
export function resolveReviewFilters(params: ReviewsHubSearchParams): ApprovedReviewFilters {
    const rating = typeof params.rating === 'string' && /^[1-5](?:\.\d{1,2})?$/.test(params.rating) ? Number(params.rating) : NaN;
    const sort = REVIEW_SORTS.some((option) => option.value === params.sort) ? params.sort : 'recent';

    return {
        collegeSlug: typeof params.college === 'string' ? params.college.trim().slice(0, 160) || undefined : undefined,
        minRating: Number.isFinite(rating) && rating >= 1 && rating <= 5 ? rating : undefined,
        sort,
        page: Math.min(1000, Math.max(1, typeof params.page === 'string' && /^\d+$/.test(params.page) ? Math.floor(Number(params.page) || 1) : 1)),
        pageSize: 10,
    };
}

/** Paginated approved reviews across all colleges (never cached — page-specific). */
export async function searchApprovedReviews(
    filters: ApprovedReviewFilters,
): Promise<Paginated<PublicReview>> {
    return toPlain(await listApprovedReviews(filters));
}

export interface ReviewSummary {
    total: number;
    average: number;
    distribution: { rating: number; count: number; percentage: number }[];
}

/**
 * Aggregate band shown above the reviews list.
 * Computed here (not in the component) so the percentages come from one query
 * over every approved review rather than the current page of results.
 */
export const getApprovedReviewSummary = cached(
    async (): Promise<ReviewSummary> => {
        const stats = await aggregateApprovedReviews();
        return {
            total: stats.total,
            average: stats.average,
            distribution: stats.distribution.map((bucket) => ({
                ...bucket,
                percentage: stats.total > 0 ? Math.round((bucket.count / stats.total) * 100) : 0,
            })),
        };
    },
    ['review-summary-public-integrity-v2'],
    { tags: [CACHE_TAGS.reviews, CACHE_TAGS.colleges], revalidate: CACHE_TTL.medium },
);

/** Filter groups for the reviews hub (college + minimum rating). */
export const buildReviewFilterGroups = cached(
    async (): Promise<FilterGroup[]> => {
        const colleges = await listReviewedColleges(40);
        return [
            {
                key: 'college',
                label: 'College',
                type: 'select',
                options: colleges.map((college) => ({
                    label: college.name,
                    value: college.slug,
                    count: college.count,
                })),
            },
            {
                key: 'rating',
                label: 'Minimum rating',
                type: 'radio',
                options: [
                    { label: '4★ and above', value: '4' },
                    { label: '3★ and above', value: '3' },
                    { label: '2★ and above', value: '2' },
                ],
            },
        ];
    },
    ['review-filter-groups-public-integrity-v2'],
    { tags: [CACHE_TAGS.reviews, CACHE_TAGS.colleges], revalidate: CACHE_TTL.long },
);

/** Resolves a college slug to its display name for headings and metadata. */
export const getReviewedCollegeName = cached(
    async (slug: string): Promise<string | null> => {
        const colleges = await listReviewedColleges(100);
        return colleges.find((college) => college.slug === slug)?.name ?? null;
    },
    ['reviewed-college-name-public-integrity-v2'],
    { tags: [CACHE_TAGS.reviews, CACHE_TAGS.colleges], revalidate: CACHE_TTL.long },
);

/* ------------------------------- write flows ------------------------------ */

export type SubmitReviewOutcome =
    | { status: 'created'; id: string; collegeName: string; collegeSlug: string }
    | { status: 'college_not_found' }
    | { status: 'duplicate' };

/**
 * Stores a public review in the moderation queue.
 * Owns the college lookup, the denormalised college name/slug stamp and the
 * duplicate guard so the Server Action stays validation + audit only.
 */
export async function submitReview(
    input: ReviewFormInput & { userId?: string; ipHash?: string },
): Promise<SubmitReviewOutcome> {
    // Revalidate public data even when called from another server-side entry point.
    input = { ...reviewFormSchema.parse(input), userId: input.userId, ipHash: input.ipHash };
    const college = await findCollegeIdentity(input.collegeId);
    if (!college || college.slug !== input.collegeSlug) return { status: 'college_not_found' };

    const collegeId = String(college._id);
    const lease = await acquireReviewGuard(reviewIdentityKeys(collegeId, input.email, input.userId));
    if (!lease) return { status: 'duplicate' };
    const duplicate = await findRecentReviewByIdentity(collegeId, input.email, new Date(Date.now() - REVIEW_DUPLICATE_WINDOW_MS), input.userId);
    if (duplicate) {
        await releaseReviewGuard(lease);
        return { status: 'duplicate' };
    }

    // Keep a short lease if the write fails ambiguously. The persisted rolling
    // duplicate read protects retries after the lease expires.
    const id = await createReview({
        college: college._id,
        collegeName: college.name,
        collegeSlug: college.slug,
        user: input.userId,
        authorName: input.isAnonymous ? 'Anonymous reviewer' : input.authorName,
        isAnonymous: input.isAnonymous,
        email: input.email,
        courseName: input.isAnonymous ? undefined : input.courseName || undefined,
        passingYear: input.isAnonymous ? undefined : input.passingYear,
        title: input.title,
        reviewText: input.reviewText,
        pros: input.pros || undefined,
        cons: input.cons || undefined,
        ratings: input.ratings,
        // Neither a session nor a supplied email establishes enrollment or
        // independent verification. Current workflow has no verification step.
        verificationStatus: 'unverified',
        moderationStatus: 'pending',
        ipHash: input.ipHash,
        createdBy: input.userId,
    });
    try { await extendReviewGuard(lease, new Date(Date.now() + REVIEW_DUPLICATE_WINDOW_MS)); }
    catch { logger.warn('review.guard_extension_failed'); }

    return { status: 'created', id, collegeName: college.name, collegeSlug: college.slug };
}

export interface ModerateReviewInput {
    id: string;
    moderationStatus: ModerationStatus;
    moderationNote?: string;
    isFeatured?: boolean;
    moderatorId: string;
}

export interface ModeratedReview {
    id: string;
    title: string;
    collegeSlug: string;
    previousStatus: string;
}

/**
 * Applies a moderation decision and refreshes the college rating breakdown,
 * because approving or hiding a review changes the published averages.
 */
export async function moderateReview(
    input: ModerateReviewInput,
): Promise<ModeratedReview | null> {
    const initial = await findReviewById(input.id);
    if (!initial) return null;
    // Serialize decisions for the same college across moderators so a stale
    // aggregate cannot overwrite a newer approved-review breakdown.
    const lease = await acquireReviewGuard([reviewModerationKey(String(initial.college))]);
    if (!lease) throw new ConflictError('Another moderation decision is underway for this college. Reload and retry.');
    try {
        const review = await findReviewById(input.id);
        if (!review) return null;
        if (String(review.college) !== String(initial.college)) throw new ConflictError('Review changed. Reload and retry.');
        if (input.moderationStatus === 'approved') {
            if (!await findCollegeIdentity(String(review.college))) throw new ConflictError('A review can only be approved for a published college.');
            if (!validPublicReviewRating(review.ratings?.overall)) throw new ConflictError('A review needs a valid overall rating before approval.');
        }
        const updated = await updateReviewModeration(input.id, {
            moderationStatus: input.moderationStatus,
            moderationNote: input.moderationNote,
            moderatedBy: input.moderatorId,
            moderatedAt: new Date(),
            ...(input.moderationStatus !== 'approved' ? { isFeatured: false } : input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
        }, { status: review.moderationStatus, updatedAt: review.updatedAt });
        if (!updated) throw new ConflictError('Review changed during moderation. Reload and retry.');
        await recomputeCollegeRating(String(review.college));
        return { id: String(review._id), title: review.title, collegeSlug: review.collegeSlug, previousStatus: review.moderationStatus };
    } finally {
        await releaseReviewGuard(lease);
    }
}

/**
 * Recalculates the denormalised rating breakdown from approved reviews.
 * Missing criteria collapse to 0 so a college whose last approved review was
 * hidden is reset instead of keeping a stale average.
 */
export async function recomputeCollegeRating(collegeId: string): Promise<void> {
    const stats = await aggregateCollegeRating(collegeId);

    await setCollegeRating(collegeId, {
        overall: Number((stats?.overall ?? 0).toFixed(2)),
        placement: Number((stats?.placement ?? 0).toFixed(2)),
        faculty: Number((stats?.faculty ?? 0).toFixed(2)),
        infrastructure: Number((stats?.infrastructure ?? 0).toFixed(2)),
        campusLife: Number((stats?.campusLife ?? 0).toFixed(2)),
        valueForMoney: Number((stats?.valueForMoney ?? 0).toFixed(2)),
        count: stats?.count ?? 0,
    });
}
