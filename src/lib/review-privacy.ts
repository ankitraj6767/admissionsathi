import type { ReviewDoc } from '@/db/models/content.model';

/** Detect recognizable direct contact and labeled personal identifiers. This
 * is deliberately not a claim that arbitrary free text is free of personal
 * details; human moderation remains indispensable. */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const MOBILE = /(?<!\d)(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}(?!\d)/g;
const INTERNATIONAL_PHONE = /(?<![A-Za-z0-9])\+(?:\d[\s().-]{0,3}){7,14}\d(?!\d)/g;
const CONTACT_LINK = /(?:\b(?:https?:\/\/)?(?:(?:wa\.me|t\.me|telegram\.me)\/[^\s<>"']+|(?:api|web)\.whatsapp\.com\/send(?:[/?#][^\s<>"']*)?)|\b(?:mailto|tel):[^\s<>"']+)/gi;
const LABELED_AADHAAR = /\b(?:aadhaar|aadhar)\s*(?:number|no\.?|id)?\s*[:#-]?\s*(?:\d[ -]?){11}\d\b/gi;
const LABELED_ID = /\b(?:pan(?:\s+card)?|passport|student\s+id|roll\s+(?:no\.?|number)|registration\s+(?:no\.?|number)|application\s+(?:no\.?|number))\s*(?:number|no\.?|id)?\s*[:#-]?\s*(?=[A-Z0-9-]*\d)[A-Z0-9-]{5,24}\b/gi;

export function redactReviewContact(value: string): string {
    const normalized = value.replace(/[\u200b-\u200f\u2060\ufeff]/g, '');
    const redacted = normalized.replace(CONTACT_LINK, '[contact removed]').replace(LABELED_AADHAAR, '[personal ID removed]')
        .replace(LABELED_ID, '[personal ID removed]').replace(EMAIL, '[contact removed]')
        .replace(MOBILE, '[contact removed]').replace(INTERNATIONAL_PHONE, '[contact removed]');
    // Keep legitimate script formatting unless the text actually contains
    // one of the recognized contact or labeled identifier patterns.
    return redacted === normalized ? value : redacted;
}
export function containsReviewContact(value: unknown): boolean {
    return typeof value === 'string' && redactReviewContact(value) !== value;
}

type SubRating = Exclude<keyof ReviewDoc['ratings'], 'overall'>;
export type PublicReview = Pick<ReviewDoc,
    'collegeName' | 'collegeSlug' | 'authorName' | 'isAnonymous' | 'courseName' | 'passingYear'
    | 'title' | 'reviewText' | 'pros' | 'cons' | 'isFeatured' | 'createdAt' | 'verificationStatus'>
    & { _id: string; ratings: { overall: number } & Record<SubRating, number | null> };

function safeText(value: unknown, maximum: number): string {
    if (typeof value !== 'string') return '';
    return redactReviewContact(value.slice(0, maximum + 512))
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
        .trim().slice(0, maximum);
}
function publicId(value: unknown): string {
    if (typeof value === 'string') return /^[a-z0-9_-]{1,64}$/i.test(value) ? value : '';
    // Mongo ObjectId is a primitive BSON identifier with an explicit hex
    // representation; never serialize a raw arbitrary object as the public ID.
    if (value && typeof value === 'object' && '_bsontype' in value && value._bsontype === 'ObjectId' &&
        'toHexString' in value && typeof value.toHexString === 'function') {
        const id = value.toHexString();
        return typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id) ? id : '';
    }
    return '';
}
function publicDate(value: unknown): Date {
    const date = value instanceof Date ? value : typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) ? new Date(value) : new Date(NaN);
    // Invalid dates serialize to null; no invented publication date.
    return Number.isFinite(date.getTime()) ? date : new Date(NaN);
}

const score = (value: unknown): number | null => validPublicReviewRating(value) ? value : null;

/** Explicit allowlist, strict primitive bounds and redaction of legacy rows.
 * A named review requires explicit false; missing/malformed anonymity is
 * treated as anonymous. Private identifiers and historical verification are
 * never returned. Public overall values are already scalar-filtered in Mongo;
 * a malformed direct caller gets an internal invalid-score sentinel. */
export function publicReviewView(row: ReviewDoc): PublicReview {
    const anonymous = row.isAnonymous !== false;
    const author = safeText(row.authorName, 120);
    const displayName = anonymous ? 'Anonymous reviewer' : !author || containsReviewContact(row.authorName) ? 'Reviewer' : author;
    const course = safeText(row.courseName, 160);
    const passingYear = typeof row.passingYear === 'number' && Number.isInteger(row.passingYear) && row.passingYear >= 1980 && row.passingYear <= 2100
        ? row.passingYear : undefined;
    return {
        _id: publicId(row._id),
        collegeName: safeText(row.collegeName, 240), collegeSlug: typeof row.collegeSlug === 'string' && /^[a-z0-9][a-z0-9-]{0,159}$/.test(row.collegeSlug) && !/\s/.test(row.collegeSlug) ? row.collegeSlug : '',
        authorName: displayName, isAnonymous: anonymous,
        courseName: anonymous || !course || containsReviewContact(row.courseName) ? undefined : course,
        passingYear: anonymous ? undefined : passingYear,
        title: safeText(row.title, 200),
        reviewText: safeText(row.reviewText, 6000),
        pros: safeText(row.pros, 1500) || undefined,
        cons: safeText(row.cons, 1500) || undefined,
        ratings: {
            overall: score(row.ratings?.overall) ?? 0,
            placement: score(row.ratings?.placement), faculty: score(row.ratings?.faculty),
            infrastructure: score(row.ratings?.infrastructure), campusLife: score(row.ratings?.campusLife), valueForMoney: score(row.ratings?.valueForMoney),
        },
        isFeatured: row.isFeatured === true,
        createdAt: publicDate(row.createdAt),
        verificationStatus: 'unverified',
    };
}

export function validPublicReviewRating(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value) && value >= 1 && value <= 5;
}
