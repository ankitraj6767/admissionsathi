// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
const mocks = vi.hoisted(() => ({ submit: vi.fn() }));
vi.mock('@/actions/review.actions', () => ({ submitReviewAction: mocks.submit }));
vi.mock('@/services/review.service', async () => ({
    REVIEW_SUB_RATINGS: (await import('@/schemas/review.schema')).RATING_FIELDS.filter(field => field.key !== 'overall'),
}));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));
import { ReviewForm } from '@/components/colleges/review-form';
import { ReviewCard } from '@/components/reviews/review-card';
import { StudentReviewsSection } from '@/components/homepage/student-reviews-section';
import { RATING_FIELDS } from '@/schemas/review.schema';
import { publicReviewView } from '@/lib/review-privacy';
import type { ReviewDoc } from '@/db/models/content.model';
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe('privacy-first review UI', () => {
    it('submits an anonymous guest review without a display name or passing year', async () => {
        mocks.submit.mockResolvedValue({ ok: true, message: 'Review received for moderation. Publication is not guaranteed.' });
        render(<ReviewForm collegeId="507f1f77bcf86cd799439011" collegeSlug="college" collegeName="College" />);
        expect(screen.queryByLabelText(/Public display name/)).not.toBeInTheDocument();
        expect(screen.queryByLabelText(/Passing year/)).not.toBeInTheDocument();
        for (const field of RATING_FIELDS) fireEvent.click(screen.getByRole('button', { name: field.label + ': 4 stars' }));
        fireEvent.change(screen.getByLabelText(/Email \(not published\)/), { target: { value: 'student@example.com' } });
        fireEvent.change(screen.getByLabelText(/Headline/), { target: { value: 'My college experience' } });
        fireEvent.change(screen.getByLabelText(/Your review/), { target: { value: 'The college facilities and support were helpful during my academic programme.' } });
        fireEvent.click(screen.getByLabelText(/I confirm this review/));
        fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));
        await screen.findByText('Review received for moderation. Publication is not guaranteed.');
        expect(mocks.submit).toHaveBeenCalledWith(expect.objectContaining({ isAnonymous: true, email: 'student@example.com', ratings: { overall: 4, placement: 4, faculty: 4, infrastructure: 4, campusLife: 4, valueForMoney: 4 } }));
    });
    it('never displays legacy verification badges, anonymous cohort or contact text', () => {
        const row = { _id: 'fixture', collegeName: 'College', collegeSlug: 'college', authorName: 'Private', isAnonymous: true, courseName: 'Rare programme', passingYear: 2025,
            title: 'Review', reviewText: 'Contact private@example.com for details', ratings: { overall: 4, placement: 0, faculty: 4, infrastructure: 4, campusLife: 4, valueForMoney: 4 },
            isFeatured: false, verificationStatus: 'document_verified', createdAt: new Date() } as unknown as ReviewDoc;
        render(<ReviewCard review={publicReviewView(row)} />);
        expect(screen.getByText('Anonymous reviewer')).toBeInTheDocument();
        expect(screen.getByText('Moderated submission')).toBeInTheDocument();
        expect(screen.getByText('Contact [contact removed] for details')).toBeInTheDocument();
        expect(screen.queryByText('Rare programme')).not.toBeInTheDocument();
        expect(screen.queryByText('Verified')).not.toBeInTheDocument();
        expect(screen.queryByText('0.0')).not.toBeInTheDocument();
    });
    it('homepage legacy badges and anonymous cohort are not shown', () => {
        render(<StudentReviewsSection heading="Verified student reviews" reviews={[{ title: 'Review', collegeName: 'College', collegeSlug: 'college', passingYear: 2025, verificationStatus: 'email_verified', createdAt: new Date(), author: 'Anonymous student', overall: 4, reviewText: 'Experience' }]} aggregate={{ average: 4, count: 1 }} config={{ showAggregate: true }} />);
        expect(screen.getByText('Moderated college reviews')).toBeInTheDocument();
        expect(screen.getByText('Anonymous reviewer')).toBeInTheDocument();
        expect(screen.queryByText('Email verified')).not.toBeInTheDocument();
        expect(screen.queryByText(/Class of 2025/)).not.toBeInTheDocument();
    });
});
