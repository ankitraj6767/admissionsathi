// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
const mocks = vi.hoisted(() => ({ submit: vi.fn() }));
vi.mock('@/actions/review.actions', () => ({ submitReviewAction: mocks.submit }));
import { ReviewForm } from '@/components/colleges/review-form';
import { ReviewSummaryBand } from '@/components/reviews/review-summary-band';
import { RATING_FIELDS } from '@/schemas/review.schema';
afterEach(() => { cleanup(); vi.resetAllMocks(); });
describe('public review experience', () => {
    it('does not display zero as a rating for a genuinely empty catalogue', () => {
        render(<ReviewSummaryBand summary={{ average: 0, total: 0, distribution: [1,2,3,4,5].map(rating => ({rating,count:0,percentage:0})) }} />);
        expect(screen.getByText(/No approved submissions yet/)).toBeInTheDocument();
        expect(screen.queryByText(/Rated 0/)).not.toBeInTheDocument();
    });
    it('focuses missing criterion and exposes required rating error', async () => {
        render(<ReviewForm collegeId="507f1f77bcf86cd799439011" collegeSlug="college" collegeName="College" />);
        fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));
        const first = screen.getByRole('button', { name: 'Overall experience: 1 star' });
        await waitFor(() => expect(first).toHaveFocus());
        expect(first).toHaveAttribute('aria-describedby', 'review-rating-overall-error');
        expect(mocks.submit).not.toHaveBeenCalled();
    });
    it('clears a hidden invalid public cohort when switching to anonymous and focuses pending receipt', async () => {
        mocks.submit.mockResolvedValue({ ok: true, message: 'Review received for moderation. Publication is not guaranteed.' });
        render(<ReviewForm collegeId="507f1f77bcf86cd799439011" collegeSlug="college" collegeName="College" />);
        const anonymous = screen.getByLabelText(/Publish anonymously/);
        fireEvent.click(anonymous);
        fireEvent.change(screen.getByLabelText(/Passing year/), { target: { value: '1900' } });
        fireEvent.click(anonymous);
        for (const field of RATING_FIELDS) fireEvent.click(screen.getByRole('button', { name: field.label + ': 4 stars' }));
        fireEvent.change(screen.getByLabelText(/Email \(not published\)/), { target: { value: 'student@example.com' } });
        fireEvent.change(screen.getByLabelText(/Headline/), { target: { value: 'My college experience' } });
        fireEvent.change(screen.getByLabelText(/Your review/), { target: { value: 'The college facilities and support were helpful during my academic programme.' } });
        fireEvent.click(screen.getByLabelText(/I confirm this review/));
        fireEvent.click(screen.getByRole('button', { name: 'Submit review' }));
        const receipt = await screen.findByRole('status');
        await waitFor(() => expect(receipt).toHaveFocus());
        expect(receipt).toHaveTextContent('New reviews are not published automatically');
        expect(mocks.submit).toHaveBeenCalledWith(expect.objectContaining({ isAnonymous: true, passingYear: undefined }));
    });
});
