import type { ReviewDoc } from '@/db/models/content.model';

/** Only detect direct contact patterns; this is not proof that arbitrary text
 * contains no personal data. Human moderation is still required. */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const MOBILE = /(?<!\d)(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}(?!\d)/g;

export function redactReviewContact(value: string): string {
    return value.replace(EMAIL, '[contact removed]').replace(MOBILE, '[contact removed]');
}
export function containsReviewContact(value: string | undefined): boolean {
    return Boolean(value && redactReviewContact(value) !== value);
}

export type PublicReview = Pick<ReviewDoc,
    '_id' | 'collegeName' | 'collegeSlug' | 'authorName' | 'isAnonymous' | 'courseName' | 'passingYear'
    | 'title' | 'reviewText' | 'pros' | 'cons' | 'ratings' | 'isFeatured' | 'createdAt' | 'verificationStatus'>;

/** Explicit allowlist and redaction of older published rows at read time.
 * No reviewer/account identifiers, moderation notes, phone/email, IP hash,
 * historical verification badge or anonymous cohort details are returned. */
export function publicReviewView(row: ReviewDoc): PublicReview {
    const anonymous = Boolean(row.isAnonymous);
    const displayName = anonymous ? 'Anonymous reviewer' : containsReviewContact(row.authorName) ? 'Reviewer' : row.authorName?.trim() || 'Reviewer';
    return {
        _id: row._id,
        collegeName: row.collegeName, collegeSlug: row.collegeSlug,
        authorName: displayName, isAnonymous: anonymous,
        courseName: anonymous || !row.courseName || containsReviewContact(row.courseName) ? undefined : row.courseName,
        passingYear: anonymous ? undefined : row.passingYear,
        title: redactReviewContact(row.title ?? ''),
        reviewText: redactReviewContact(row.reviewText ?? ''),
        pros: row.pros ? redactReviewContact(row.pros) : undefined,
        cons: row.cons ? redactReviewContact(row.cons) : undefined,
        ratings: {
            overall: row.ratings?.overall, placement: row.ratings?.placement, faculty: row.ratings?.faculty,
            infrastructure: row.ratings?.infrastructure, campusLife: row.ratings?.campusLife, valueForMoney: row.ratings?.valueForMoney,
        },
        isFeatured: row.isFeatured,
        createdAt: row.createdAt,
        // Historical labels did not reliably prove ownership or enrollment.
        verificationStatus: 'unverified',
    };
}

export function validPublicReviewRating(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 5;
}
