// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ reschedule: vi.fn(), refresh: vi.fn(), cancel: vi.fn(), feedback: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mock.refresh }) }));
vi.mock('@/actions/counselling.actions', () => ({
    rescheduleBookingAction: mock.reschedule, cancelBookingAction: mock.cancel, submitBookingFeedbackAction: mock.feedback,
}));
import { BookingActions } from '@/components/dashboard/booking-actions';

describe('student reschedule precise request time', () => {
    it('sends India wall time as the correct explicit instant across midnight', async () => {
        mock.reschedule.mockResolvedValue({ ok: true, message: 'Preferred time updated. Request still awaits confirmation.' });
        render(<BookingActions bookingId="owner-booking" canModify canReview={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Request new time' }));
        expect(screen.getByText(/India Standard Time \(IST, UTC\+5:30\)/)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Preferred new date and time'), { target: { value: '2099-01-02T00:15' } });
        await act(async () => { fireEvent.submit(screen.getByRole('button', { name: 'Send time request' }).closest('form')!); });
        await waitFor(() => expect(mock.reschedule).toHaveBeenCalledExactlyOnceWith({
            bookingId: 'owner-booking', scheduledAt: '2099-01-01T18:45:00.000Z',
        }));
        expect(await screen.findByRole('status')).toHaveTextContent('Request still awaits confirmation');
    });
});
