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
    durationMinutes: 30, actionRevision: 'a'.repeat(64), mode: 'Video Call', meetingLink: 'https://meet.google.com/abc-defg-hij', ...extra,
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
        const requested = screen.getByRole('heading', { name: 'loan counselling' }).closest('li')!;
        expect(within(requested).getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
        expect(within(requested).getByRole('button', { name: 'Request new time' })).toBeInTheDocument();
        for (const type of ['career', 'college', 'course']) {
            const confirmed = screen.getByRole('heading', { name: type + ' counselling' }).closest('li')!;
            expect(within(confirmed).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
        }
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

    it('offers same-request recovery on unscheduled and expired requests, not on expired reserved sessions', async () => {
        mock.bookings.mockResolvedValue([
            row('loan', { status: 'requested', scheduledAt: undefined }),
            row('career', { status: 'requested', scheduledAt: new Date(now - 86_400_000).toISOString() }),
            row('college', { scheduledAt: new Date(now - 86_400_000).toISOString() }),
            row('course', { status: 'requested', actionRevision: undefined, scheduledAt: undefined }),
        ]);
        render(await BookingsPage());
        for (const type of ['loan', 'career']) {
            const card = screen.getByRole('heading', { name: type + ' counselling' }).closest('li')!;
            expect(within(card).getByRole('button', { name: 'Request new time' })).toBeInTheDocument();
            expect(within(card).getByRole('button', { name: 'Cancel booking' })).toBeInTheDocument();
        }
        for (const type of ['college', 'course']) {
            const card = screen.getByRole('heading', { name: type + ' counselling' }).closest('li')!;
            expect(within(card).queryByRole('button', { name: 'Cancel booking' })).not.toBeInTheDocument();
        }
        expect(screen.queryByRole('link', { name: 'choose a new preferred time' })).not.toBeInTheDocument();
    });

    it('overview offers the current confirmed booking instead of an empty upcoming claim', async () => {
        mock.bookings.mockResolvedValue([row('career')]);
        render(await DashboardOverviewPage());
        expect(screen.getByText(/1 confirmed session is within the recorded time window/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Open booking and joining details' })).toHaveAttribute('href', '/dashboard/bookings');
        expect(screen.queryByText('No upcoming scheduled sessions in this list')).not.toBeInTheDocument();
    });

    it('overview directs students to an existing stale request instead of creating a duplicate', async () => {
        mock.bookings.mockResolvedValue([row('loan', { status: 'requested', scheduledAt: undefined })]);
        render(await DashboardOverviewPage());
        expect(screen.getByText('1 unconfirmed request has no upcoming preferred time.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Review the existing requests' })).toHaveAttribute('href', '/dashboard/bookings');
    });

    it('failed account booking read never claims there are no appointments', async () => {
        mock.bookings.mockImplementationOnce(async () => { markReadFailure(); return []; });
        render(await BookingsPage());
        expect(screen.getByRole('heading', { name: 'Could not load your bookings' })).toBeInTheDocument();
        expect(screen.queryByText('No counselling sessions yet')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry loading' })).toBeInTheDocument();
    });
});
