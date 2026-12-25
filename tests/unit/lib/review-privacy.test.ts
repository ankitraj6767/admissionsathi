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
    it('fails closed on missing anonymity and malformed legacy nested data', () => {
        const legacy = { ...row, isAnonymous: undefined, authorName: 'PRIVATE_NAME', courseName: 'PRIVATE_COHORT', passingYear: 'PRIVATE_YEAR',
            title: { private: 'PRIVATE_TITLE' }, reviewText: 'Useful description', pros: { private: 'PRIVATE_PRO' },
            ratings: { overall: 4, placement: { private: 'PRIVATE_VALUE' }, faculty: 9, infrastructure: 3 },
            isFeatured: 'PRIVATE_FEATURE', createdAt: { private: 'PRIVATE_DATE' } } as unknown as ReviewDoc;
        const view = publicReviewView(legacy);
        expect(view.isAnonymous).toBe(true);
        expect(view.authorName).toBe('Anonymous reviewer');
        expect(view.courseName).toBeUndefined();
        expect(view.passingYear).toBeUndefined();
        expect(view.ratings).toMatchObject({ overall: 4, placement: null, faculty: null, infrastructure: 3 });
        expect(view.isFeatured).toBe(false);
        expect(view.verificationStatus).toBe('unverified');
        expect(JSON.stringify(view)).not.toContain('PRIVATE');
    });
    it('redacts direct contact links, labeled identity numbers and zero-width-split contact patterns without masking normal ranks or fees', () => {
        for (const privateText of ['https://api.whatsapp.com/send?phone=919876543210&text=private', 'https://wa.me/919876543210', 'Aadhaar number: 1234 5678 9012', 'Student ID: A12345678', 'stu\u200bdent@example.com', '+1 (415) 555-0199']) {
            expect(containsReviewContact(privateText), privateText).toBe(true);
            expect(redactReviewContact(privateText), privateText).not.toContain(privateText);
        }
        expect(redactReviewContact('Rank 12500 and fees 150000 for 2026')).toBe('Rank 12500 and fees 150000 for 2026');
    });
    it('uses normalized hashed identities with separate account/email/moderation namespaces', () => {
        const keys = reviewIdentityKeys('college', 'Student@Example.com', 'user');
        expect(keys).toHaveLength(1);
        const guest = reviewIdentityKeys('college', 'Student@Example.com');
        expect(guest).toHaveLength(1);
        expect(guest).not.toEqual(keys);
        expect(guest).toEqual(reviewIdentityKeys('college', ' student@example.com '));
        expect(keys).toEqual(reviewIdentityKeys('college', ' student@example.com ', 'user'));
        expect(reviewIdentityKeys('college', 'other@example.com', 'user').some(key => keys.includes(key))).toBe(true);
        expect(reviewIdentityKeys('other', 'student@example.com', 'user').some(key => keys.includes(key))).toBe(false);
        expect(reviewRateIdentity('email', 'student@example.com')).not.toBe(reviewRateIdentity('account', 'student@example.com'));
        expect(keys).not.toContain(reviewModerationKey('college'));
        expect(keys.every(key => /^[a-f0-9]{64}$/.test(key))).toBe(true);
    });
});
