import { describe, expect, it } from 'vitest';
import type { ReviewDoc } from '@/db/models/content.model';
import { containsReviewContact, publicReviewView, redactReviewContact, validPublicReviewRating } from '@/lib/review-privacy';
import { reviewIdentityKeys, reviewModerationKey, reviewRateIdentity } from '@/lib/review-guard-key';
const row = {
    _id: 'fixture', collegeName: 'College', collegeSlug: 'college', user: 'private-user', authorName: 'Name',
    email: 'private@example.test', ipHash: 'private-ip', moderatedBy: 'private-moderator', moderationNote: 'private-note',
    isAnonymous: true, courseName: 'Rare programme', passingYear: 2025, title: 'Review headline',
    reviewText: 'Contact private@example.test or call +91 9876543210 for details.', pros: 'Email abc@example.com', cons: 'Facilities',
    ratings: { overall: 4, placement: 4, faculty: 4, infrastructure: 4, campusLife: 4, valueForMoney: 4 },
    verificationStatus: 'document_verified', helpfulCount: 500, isFeatured: true, createdAt: new Date(),
} as unknown as ReviewDoc;
describe('review data privacy', () => {
    it('returns only allowlisted fields with contact text redacted and anonymous cohort hidden', () => {
        const view = publicReviewView(row);
        expect(view.authorName).toBe('Anonymous reviewer');
        expect(view.courseName).toBeUndefined();
        expect(view.passingYear).toBeUndefined();
        expect(view.verificationStatus).toBe('unverified');
        expect(view.reviewText).toBe('Contact [contact removed] or call [contact removed] for details.');
        const serialized = JSON.stringify(view);
        for (const secret of ['private-user', 'private@example.test', 'private-ip', 'private-moderator', 'private-note', 'Rare programme', '9876543210', 'abc@example.com']) expect(serialized).not.toContain(secret);
        expect(view).not.toHaveProperty('helpfulCount');
    });
    it('keeps legitimate named public fields and detects only direct contact patterns', () => {
        const view = publicReviewView({ ...row, isAnonymous: false, authorName: 'Campus reviewer' });
        expect(view).toMatchObject({ authorName: 'Campus reviewer', courseName: 'Rare programme', passingYear: 2025 });
        expect(containsReviewContact('Reach me at +91-98765-43210')).toBe(true);
        expect(containsReviewContact('student@example.com')).toBe(true);
        expect(redactReviewContact('The batch was 2024 and fees were 50000 rupees')).toBe('The batch was 2024 and fees were 50000 rupees');
        expect(validPublicReviewRating(0)).toBe(false);
        expect(validPublicReviewRating(4.5)).toBe(true);
    });
    it('uses normalized hashed identities with separate account/email/moderation namespaces', () => {
        const keys = reviewIdentityKeys('college', 'Student@Example.com', 'user');
        expect(keys).toHaveLength(2);
        expect(keys).toEqual(reviewIdentityKeys('college', ' student@example.com ', 'user'));
        expect(reviewIdentityKeys('college', 'other@example.com', 'user').some(key => keys.includes(key))).toBe(true);
        expect(reviewIdentityKeys('other', 'student@example.com', 'user').some(key => keys.includes(key))).toBe(false);
        expect(reviewRateIdentity('email', 'student@example.com')).not.toBe(reviewRateIdentity('account', 'student@example.com'));
        expect(keys).not.toContain(reviewModerationKey('college'));
        expect(keys.every(key => /^[a-f0-9]{64}$/.test(key))).toBe(true);
    });
});
