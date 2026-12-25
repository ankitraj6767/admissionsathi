// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
const mock = vi.hoisted(() => ({ actor: vi.fn(), bookings: vi.fn(), saved: vi.fn(), predictions: vi.fn(), loans: vi.fn(), refresh: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requireAuthPage: mock.actor }));
vi.mock('@/services/counselling.service', () => ({ getBookingsForUser: mock.bookings }));
vi.mock('@/services/saved.service', () => ({ listSavedItems: mock.saved }));
vi.mock('@/services/predictor.service', () => ({ listUserPredictionSessions: mock.predictions }));
vi.mock('@/services/finance.service', () => ({ listUserLoanCalculations: mock.loans }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mock.refresh }) }));
vi.mock('@/actions/counselling.actions', () => ({ cancelBookingAction: vi.fn(), rescheduleBookingAction: vi.fn(), submitBookingFeedbackAction: vi.fn() }));
import BookingsPage from '@/app/(public)/dashboard/bookings/page';
import DashboardOverviewPage from '@/app/(public)/dashboard/page';

const now = Date.parse('2030-01-01T10:00:00Z');
const row = (type: string, extra: Record<string, unknown> = {}) => ({
    _id: type, type, status: 'confirmed', reference: 'BK-'+type, scheduledAt: new Date(now).toISOString(),
    durationMinutes: 30, mode: 'Video Call', meetingLink: 'https://meet.google.com/abc-defg-hij', ...extra,
});

beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    mock.actor.mockResolvedValue({ id: 'live-owner' });
    mock.saved.mockResolvedValue([]); mock.predictions.mockResolvedValue([]); mock.loans.mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());

describe('student booking joins during the recorded schedule', () => {
    it('allows joining at start and within duration, not after end or for other statuses, preserving owner scope', async () => {
        mock.bookings.mockResolvedValue([
            row('career'), row('college', { status: 'rescheduled', scheduledAt: new Date(now - 10 * 60_000).toISOString() }),
            row('course', { scheduledAt: new Date(now - 30 * 60_000).toISOString() }),
            row('loan', { status: 'requested' }), row('cancelled', { status: 'cancelled' }),
            row('phone', { mode: 'Phone Call' }), row('unknown', { durationMinutes: undefined }),
        ]);
        const { container } = render(await BookingsPage());
        expect(mock.bookings).toHaveBeenCalledWith('live-owner');
        const group = screen.getByRole('heading', { name: 'Within your scheduled session window' });
        expect(group).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: /Join session/ })).toHaveLength(2);
        expect(screen.queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Request new time' })).not.toBeInTheDocument();
        expect(screen.getByText(/Phone session recorded. No video meeting link is required/)).toBeInTheDocument();
        expect(screen.getByText(/preferred time passed without a recorded confirmation/)).toBeInTheDocument();
        const past = screen.getByRole('heading', { name: 'course counselling' }).closest('li')!;
        expect(within(past).queryByRole('link', { name: /Join session/ })).not.toBeInTheDocument();
        expect(container.innerHTML).not.toContain('javascript:');
    });

    it('only shows future modification controls and does not expose a phone record’s video URL', async () => {
        mock.bookings.mockResolvedValue([row('phone', { mode: 'Phone Call', scheduledAt: new Date(now + 60_000).toISOString() })]);
        render(await BookingsPage());
        expect(screen.getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Request new time' })).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /Join session/ })).not.toBeInTheDocument();
    });

    it('overview offers the current confirmed booking instead of an empty upcoming claim', async () => {
        mock.bookings.mockResolvedValue([row('career')]);
        render(await DashboardOverviewPage());
        expect(screen.getByText(/1 confirmed session is within the recorded time window/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Open booking and joining details' })).toHaveAttribute('href', '/dashboard/bookings');
        expect(screen.queryByText('No upcoming scheduled sessions in this list')).not.toBeInTheDocument();
    });

    it('failed account booking read never claims there are no appointments', async () => {
        mock.bookings.mockImplementationOnce(async () => { markReadFailure(); return []; });
        render(await BookingsPage());
        expect(screen.getByRole('heading', { name: 'Could not load your bookings' })).toBeInTheDocument();
        expect(screen.queryByText('No counselling sessions yet')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry loading' })).toBeInTheDocument();
    });
});
