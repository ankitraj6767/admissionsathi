// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DashboardLayout from '@/app/(public)/dashboard/layout';
import DashboardOverviewPage from '@/app/(public)/dashboard/page';
import BookingsPage from '@/app/(public)/dashboard/bookings/page';
import SavedItemsPage from '@/app/(public)/dashboard/saved/page';
import PredictionHistoryPage from '@/app/(public)/dashboard/predictions/page';
import LoanHistoryPage from '@/app/(public)/dashboard/loans/page';
import NotificationsPage from '@/app/(public)/dashboard/notifications/page';
import { BookingActions } from '@/components/dashboard/booking-actions';
import { SavedItemRemoveButton } from '@/components/dashboard/saved-item-remove';
import { DashboardLoadingPanel } from '@/components/dashboard/dashboard-loading-panel';
import { markReadFailure } from '@/lib/db-read-context';
import { bookingDateLabel, dashboardInternalLink, dashboardWebLink, formatLoanTenure, groupDashboardBookings, predictionInputFacts } from '@/lib/dashboard-presentation';

const mocks = vi.hoisted(() => ({
    actor: vi.fn(), listSaved: vi.fn(), grouped: vi.fn(), bookings: vi.fn(), predictions: vi.fn(), loans: vi.fn(), loanPage: vi.fn(), loanEnquiries: vi.fn(), notifications: vi.fn(),
    removeSaved: vi.fn(), cancel: vi.fn(), reschedule: vi.fn(), feedback: vi.fn(),
    pathname: '/dashboard', refresh: vi.fn(), signOut: vi.fn(), flush: vi.fn(),
}));

vi.mock('next/navigation', () => ({ usePathname: () => mocks.pathname, useRouter: () => ({ refresh: mocks.refresh, push: vi.fn(), prefetch: vi.fn() }) }));
vi.mock('next-auth/react', () => ({ signOut: mocks.signOut }));
vi.mock('@/lib/analytics/client', () => ({ flushFirstParty: mocks.flush }));
vi.mock('@/lib/auth/session', () => ({ requireAuthPage: mocks.actor }));
vi.mock('@/services/saved.service', () => ({ listSavedItems: mocks.listSaved, listSavedItemsPage: mocks.grouped }));
vi.mock('@/services/counselling.service', () => ({ getBookingsForUser: mocks.bookings }));
vi.mock('@/services/predictor.service', () => ({ listUserPredictionSessions: mocks.predictions }));
vi.mock('@/services/loan-enquiry-history.service', () => ({ getOwnerLoanEnquiryPage: mocks.loanEnquiries }));
vi.mock('@/db/repositories/owner-loan-calculation-page.repository', () => ({ readOwnerLoanCalculationPage: mocks.loanPage }));
vi.mock('@/actions/loan-enquiry.actions', () => ({ withdrawLoanEnquiryAction: vi.fn() }));
vi.mock('@/services/finance.service', () => ({ listUserLoanCalculations: mocks.loans }));
vi.mock('@/db/repositories/owner-notification-page.repository', () => ({ readOwnerNotificationPage: mocks.notifications }));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: (data: unknown) => data }));
vi.mock('@/actions/saved.actions', () => ({ removeSavedItemAction: mocks.removeSaved }));
vi.mock('@/actions/counselling.actions', () => ({ cancelBookingAction: mocks.cancel, rescheduleBookingAction: mocks.reschedule, submitBookingFeedbackAction: mocks.feedback }));

const savedFixture = { id: 'saved-a', entityType: 'college', entitySlug: 'fixture-college', entityName: 'Fixture college', href: '/colleges/fixture-college', createdAt: '2026-12-24T00:00:00Z' };
const future = () => new Date(Date.now() + 86_400_000).toISOString();
const bookingFixture = () => ({ _id: 'booking-a', type: 'career', status: 'confirmed', reference: 'BOOK-A', scheduledAt: future(), counsellorName: 'Recorded counsellor', durationMinutes: 30, mode: 'Video Call', meetingLink: 'https://meet.google.com/abc-defg-hij', internalNotes: 'Private staff notes not shown', studentName: 'Private student field' });

beforeEach(() => {
    mocks.actor.mockResolvedValue({ id: 'owner-a', name: 'Ankit Test' });
    mocks.listSaved.mockResolvedValue([]);
    mocks.grouped.mockResolvedValue({ grouped: {}, hasNext: false });
    mocks.bookings.mockResolvedValue([]);
    mocks.predictions.mockResolvedValue([]);
    mocks.loans.mockResolvedValue([]);
    mocks.loanPage.mockResolvedValue({ items: [], hasNext: false });
    mocks.loanEnquiries.mockResolvedValue({ items: [], hasNext: false });
    mocks.notifications.mockResolvedValue({ items: [], hasNext: false });
    mocks.cancel.mockResolvedValue({ ok: true, message: 'Cancelled.' });
    mocks.reschedule.mockResolvedValue({ ok: true, message: 'Rescheduled.' });
    mocks.feedback.mockResolvedValue({ ok: true, message: 'Thanks.' });
    mocks.removeSaved.mockResolvedValue({ ok: true, message: 'Removed.' });
    mocks.pathname = '/dashboard';
});

describe('student dashboard presentation', () => {
    it('groups only genuinely upcoming active bookings and sorts nearest first', () => {
        const now = Date.parse('2027-01-01T00:00:00Z');
        const bookings = [
            { status: 'confirmed', scheduledAt: '2027-01-03T00:00:00Z', id: 'late' },
            { status: 'requested', scheduledAt: '2027-01-01T01:00:00Z', id: 'soon' },
            { status: 'completed', scheduledAt: '2027-01-02T00:00:00Z', id: 'done' },
            { status: 'cancelled', scheduledAt: '2027-01-02T00:00:00Z', id: 'cancelled' },
            { status: 'no_show', scheduledAt: '2027-01-02T00:00:00Z', id: 'missed' },
            { status: 'requested', id: 'unscheduled' },
        ];
        const grouped = groupDashboardBookings(bookings, now);
        expect(grouped.upcoming.map(row => row.id)).toEqual(['soon', 'late']);
        expect(grouped.unscheduled.map(row => row.id)).toEqual(['unscheduled']);
        expect(grouped.history.map(row => row.id)).toEqual(['done', 'cancelled', 'missed']);
        expect(bookingDateLabel('2027-01-01T00:00:00Z')).toMatch(/05:30|5:30/);
        expect(bookingDateLabel('2027-01-01T00:00:00Z')).toContain('IST');
        expect(bookingDateLabel(undefined)).toBe('Scheduled time not recorded');
    });

    it('preserves exact tenure and input values, but never exposes internal or anonymous fields', () => {
        expect(formatLoanTenure(18)).toBe('1 yr 6 mo');
        expect(formatLoanTenure(0)).toBe('0 mo');
        expect(predictionInputFacts({ metricValue: 0, category: 'General', anonymousId: 'private', internalToken: 'secret', branches: ['Engineering'] })).toEqual([
            { label: 'Entered metric', value: '0' }, { label: 'Category', value: 'General' }, { label: 'Branches', value: 'Engineering' },
        ]);
        expect(dashboardInternalLink('/dashboard/bookings')).toBe('/dashboard/bookings');
        expect(dashboardInternalLink('/\\outside.example')).toBeNull();
        expect(dashboardWebLink('javascript:alert(1)')).toBeNull();
        expect(dashboardWebLink('https://user:pass@outside.example')).toBeNull();
    });

    it('authenticated layout retains account navigation and mobile sign out', async () => {
        mocks.pathname = '/dashboard/profile';
        render(await DashboardLayout({ children: <p>Account content</p> }));
        expect(mocks.actor).toHaveBeenCalledWith('/login');
        expect(screen.getByRole('heading', { level: 1, name: 'Hi, Ankit' })).toBeInTheDocument();
        const nav = screen.getByRole('navigation', { name: 'Dashboard' });
        expect(within(nav).getAllByRole('link')).toHaveLength(8);
        expect(within(nav).getByRole('link', { name: 'Comparison shares' })).toHaveAttribute('href', '/dashboard/comparison-shares');
        expect(within(nav).getByRole('link', { name: 'Profile & privacy' })).toHaveAttribute('aria-current', 'page');
        fireEvent.click(within(nav).getByRole('button', { name: 'Sign out' }));
        expect(mocks.flush).toHaveBeenCalled();
        expect(mocks.signOut).toHaveBeenCalledWith({ redirectTo: '/' });
    });

    it('overview only fetches the owner records, labels capped samples honestly and links the real student tools', async () => {
        mocks.listSaved.mockResolvedValue([savedFixture]);
        mocks.bookings.mockResolvedValue([bookingFixture(), { ...bookingFixture(), _id: 'no-show', status: 'no_show', reference: 'EXCLUDED-NO-SHOW' }]);
        render(await DashboardOverviewPage());
        expect(mocks.listSaved).toHaveBeenCalledWith('owner-a', { limit: 6 });
        expect(mocks.bookings).toHaveBeenCalledWith('owner-a');
        expect(mocks.predictions).toHaveBeenCalledWith('owner-a', 5);
        expect(mocks.loans).toHaveBeenCalledWith('owner-a', 5);
        expect(screen.getByText(/not your lifetime totals/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Saved items.*1 shown · up to 6/ })).toBeInTheDocument();
        const tools = within(screen.getByRole('region', { name: 'Turn your shortlist into an action plan' }));
        expect(tools.getByRole('link', { name: 'Open admission planner' })).toHaveAttribute('href', '/admission-planner');
        expect(tools.getByRole('link', { name: 'Review saved applications' })).toHaveAttribute('href', '/dashboard/application-readiness');
        expect(tools.getByRole('link', { name: /Find colleges/ })).toHaveAttribute('href', '/college-match');
        expect(tools.getByRole('link', { name: /Check dates/ })).toHaveAttribute('href', '/admission-calendar');
        expect(tools.getByRole('link', { name: /Compare priorities/ })).toHaveAttribute('href', '/college-decision');
        expect(tools.getByRole('link', { name: /Explore careers/ })).toHaveAttribute('href', '/career-explorer');
        expect(screen.getByText('Reference BOOK-A')).toBeInTheDocument();
        expect(screen.queryByText(/EXCLUDED-NO-SHOW/)).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'No predictor runs yet' })).toBeInTheDocument();
    });

    it('keeps healthy overview sections and never labels failed reads zero or empty', async () => {
        mocks.listSaved.mockResolvedValueOnce([savedFixture]);
        mocks.bookings.mockImplementationOnce(async () => { markReadFailure(); return []; });
        mocks.predictions.mockRejectedValueOnce(new Error('private error details'));
        render(await DashboardOverviewPage());
        expect(screen.getByRole('link', { name: /Saved items.*1 shown/ })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Bookings.*Unavailable.*Count not confirmed/ })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Predictor runs.*Unavailable.*Count not confirmed/ })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Could not load your bookings' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Could not load predictor history' })).toBeInTheDocument();
        expect(screen.queryByText('No upcoming scheduled sessions in this list')).not.toBeInTheDocument();
        expect(screen.queryByText('No predictor runs yet')).not.toBeInTheDocument();
        expect(screen.queryByText('private error details')).not.toBeInTheDocument();
        expect(screen.getByText('Fixture college')).toBeInTheDocument();
        mocks.refresh.mockClear();
        fireEvent.click(screen.getAllByRole('button', { name: 'Retry loading' })[0]);
        expect(mocks.refresh).toHaveBeenCalledOnce();
    });

    it('saved page distinguishes failed reads from an empty private shortlist', async () => {
        mocks.grouped.mockImplementationOnce(async () => { markReadFailure(); return { grouped: {}, hasNext: false }; });
        render(await SavedItemsPage());
        expect(screen.getByRole('heading', { name: 'Could not load your saved items' })).toBeInTheDocument();
        expect(screen.queryByText('You have not saved anything yet')).not.toBeInTheDocument();
        expect(screen.queryByText(/0 items shown/)).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry loading' })).toBeInTheDocument();
    });

    it('saved page reports only recent displayed records and labels removal by item', async () => {
        mocks.grouped.mockResolvedValue({ grouped: { college: [savedFixture] }, hasNext: true });
        render(await SavedItemsPage());
        expect(mocks.grouped).toHaveBeenCalledWith('owner-a', 1);
        expect(screen.getByText(/1 item shown on page 1, up to 24 at a time/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Fixture college' })).toHaveAttribute('href', '/colleges/fixture-college');
        expect(screen.getByRole('button', { name: 'Remove Fixture college from saved items' })).toBeInTheDocument();
    });

    it('opens older owner pages with bounded navigation, retains unavailable labels and distinguishes empty later pages', async () => {
        mocks.grouped.mockResolvedValueOnce({ grouped: { college: [{ ...savedFixture, href: '', availability: 'unavailable' }] }, hasNext: true })
            .mockResolvedValueOnce({ grouped: {}, hasNext: false });
        const { rerender } = render(await SavedItemsPage({ searchParams: Promise.resolve({ page: '5' }) }));
        expect(mocks.grouped).toHaveBeenCalledWith('owner-a', 5);
        expect(screen.getByText('Fixture college')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Fixture college' })).not.toBeInTheDocument();
        const nav = screen.getByRole('navigation', { name: 'Saved item pages' });
        expect(within(nav).getByRole('link', { name: 'Previous page' })).toHaveAttribute('href', '/dashboard/saved?page=4');
        expect(within(nav).getByRole('link', { name: 'Next page' })).toHaveAttribute('href', '/dashboard/saved?page=6');
        expect(within(nav).getByRole('link', { name: 'First page' })).toHaveAttribute('href', '/dashboard/saved');
        rerender(await SavedItemsPage({ searchParams: Promise.resolve({ page: '6' }) }));
        expect(screen.getByRole('heading', { name: 'No saved items on this page' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'You have not saved anything yet' })).not.toBeInTheDocument();
    });

    it('retains confirmed saved labels and offers a retry for unconfirmed public links', async () => {
        mocks.grouped.mockResolvedValueOnce({ grouped: { college: [{ ...savedFixture, href: '', availability: 'unconfirmed' }] }, hasNext: false });
        render(await SavedItemsPage());
        expect(screen.getByText('Fixture college')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Fixture college' })).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Could not verify saved catalogue links' })).toBeInTheDocument();
        mocks.refresh.mockClear();
        fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }));
        expect(mocks.refresh).toHaveBeenCalledOnce();
    });

    it('empty saved, booking and predictor pages offer real next steps without invented records', async () => {
        const { rerender } = render(await SavedItemsPage());
        expect(screen.getByRole('heading', { name: 'You have not saved anything yet' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Explore colleges' })).toHaveAttribute('href', '/colleges');
        rerender(await BookingsPage());
        expect(screen.getByRole('heading', { name: 'No counselling sessions yet' })).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'Book free counselling' }).every(link => link.getAttribute('href') === '/book-counselling')).toBe(true);
        rerender(await PredictionHistoryPage());
        expect(screen.getByRole('heading', { name: 'No predictor runs yet' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Open predictors' })).toHaveAttribute('href', '/predictors');
    });

    it('bookings display actual status, time zone and safe meeting links without internal notes', async () => {
        mocks.bookings.mockResolvedValue([
            bookingFixture(),
            { ...bookingFixture(), _id: 'pending', status: 'requested', scheduledAt: undefined, reference: 'WAITING-A', meetingLink: undefined },
            { ...bookingFixture(), _id: 'bad-link', meetingLink: 'javascript:alert(1)', reference: 'BAD-LINK' },
            { ...bookingFixture(), _id: 'completed', status: 'completed', reference: 'DONE-A' },
        ]);
        const { container } = render(await BookingsPage());
        expect(mocks.bookings).toHaveBeenCalledWith('owner-a');
        expect(screen.getByRole('heading', { name: 'Upcoming requests and sessions' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Active bookings without a recorded time' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Past and other bookings' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Join session/ })).toHaveAttribute('href', 'https://meet.google.com/abc-defg-hij');
        expect(screen.getByText('Scheduled time not recorded')).toBeInTheDocument();
        expect(container.innerHTML).not.toContain('javascript:');
        expect(container.innerHTML).not.toContain('Private staff notes not shown');
        expect(container.innerHTML).not.toContain('Private student field');
    });

    it('prediction history labels stored estimates, keeps zero input and safely handles missing result detail', async () => {
        mocks.predictions.mockResolvedValue([
            { _id: 'run-1', predictorSlug: 'fixture-predictor', createdAt: '2026-12-24', datasetVersion: 4, storedResultRows: 2, resultCount: 2, inputs: { metricValue: 0, anonymousId: 'private-value' }, results: [{ collegeName: 'Example College', branchName: { unexpected: 'bad' }, collegeSlug: 'example-college', band: 'high', previousClosing: 0 }, null] },
            { _id: 'run-2', predictorSlug: 'empty-predictor', createdAt: '2026-12-24', resultCount: 0, inputs: null, results: [] },
        ]);
        const { container } = render(await PredictionHistoryPage());
        expect(mocks.predictions).toHaveBeenCalledWith('owner-a', 30);
        expect(screen.getByText(/not guaranteed admission outcomes/)).toBeInTheDocument();
        expect(screen.getByText(/2 recorded results.*Dataset version 4/)).toBeInTheDocument();
        expect(screen.getByText('Entered metric')).toBeInTheDocument();
        expect(screen.getByText('0')).toBeInTheDocument();
        expect(screen.getByText('Programme not recorded')).toBeInTheDocument();
        expect(screen.getByText('Previous closing: 0')).toBeInTheDocument();
        expect(screen.getByText('Stored band: High')).toBeInTheDocument();
        expect(screen.getAllByText(/Dataset year not recorded/)).toHaveLength(2);
        expect(screen.queryByRole('link', { name: 'Example College' })).not.toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /Run again/ })).not.toBeInTheDocument();
        expect(screen.getByText(/That does not mean no college is available/)).toBeInTheDocument();
        expect(container.innerHTML).not.toContain('private-value');
        expect(container.innerHTML).not.toContain('unexpected');
    });

    it('prediction history distinguishes read failure and only links canonical current identities with recorded metric/source scope', async () => {
        mocks.predictions.mockRejectedValueOnce(new Error('private outage detail')).mockResolvedValueOnce([
            { _id: 'run-1', predictorSlug: 'old-name', currentPredictorSlug: 'current-predictor', createdAt: '2026-12-24', datasetYear: 2025, metricKind: 'rank', datasetVersion: 3, resultCount: 1, storedResultRows: 1, inputs: { metricValue: 123 }, results: [{ collegeName: 'Exact college', currentCollegeSlug: 'current-college', band: 'moderate', category: 'OPEN', quota: 'AI', round: 5, previousClosing: 500 }] }
        ]);
        const { rerender } = render(await PredictionHistoryPage());
        expect(screen.getByRole('heading', { name: 'Could not load predictor history' })).toBeInTheDocument();
        expect(screen.queryByText('No predictor runs yet')).not.toBeInTheDocument();
        expect(screen.queryByText(/private outage detail/)).not.toBeInTheDocument();
        mocks.refresh.mockClear();
        fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }));
        expect(mocks.refresh).toHaveBeenCalledOnce();
        rerender(await PredictionHistoryPage());
        expect(screen.getByText(/Dataset year 2025/)).toBeInTheDocument();
        expect(screen.getByText(/Metric: rank/)).toBeInTheDocument();
        expect(screen.getByText('OPEN · AI · Round 5')).toBeInTheDocument();
        expect(screen.getByText('Previous closing rank: 500')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Exact college' })).toHaveAttribute('href', '/colleges/current-college');
        expect(screen.getByRole('link', { name: /Run again/ })).toHaveAttribute('href', '/predictors/current-predictor');
    });

    it('loans and notifications use actual saved scenarios and safe owner-scoped links', async () => {
        mocks.loanPage.mockResolvedValue({ items: [{ _id: 'loan-1', createdAt: '2026-12-24', loanAmount: 100000, interestRate: 8, tenureMonths: 18, moratoriumMonths: 6, emi: 6000, totalRepayment: 108000 }], hasNext: false });
        const { rerender, container } = render(await LoanHistoryPage());
        expect(mocks.loanPage).toHaveBeenCalledWith('owner-a', 1);
        expect(screen.getByText('1 yr 6 mo')).toBeInTheDocument();
        expect(screen.getByText(/not current lender terms or approved loan offers/)).toBeInTheDocument();
        mocks.notifications.mockResolvedValue({ items: [{ _id: 'notice', title: 'Recorded alert', body: 'Your booking notice', createdAt: '2026-12-24', actionUrl: '/dashboard/bookings' }, { _id: 'bad', title: 'Broken URL', body: 'Alert', createdAt: '2026-12-24', actionUrl: 'javascript:alert(1)' }], hasNext: false });
        rerender(await NotificationsPage());
        expect(mocks.notifications).toHaveBeenCalledWith('owner-a', 1, 'all');
        expect(screen.getByRole('link', { name: 'Open related page →' })).toHaveAttribute('href', '/dashboard/bookings');
        expect(screen.getAllByText('Unread')).toHaveLength(2);
        expect(container.innerHTML).not.toContain('javascript:');
    });

    it('does not imply an empty inbox when a database read fails', async () => {
        mocks.notifications.mockImplementationOnce(async () => { markReadFailure(); return { items: [], hasNext: false }; });
        render(await NotificationsPage());
        expect(screen.getByRole('status')).toHaveTextContent('Could not load notifications');
        expect(screen.queryByText('No notifications yet')).not.toBeInTheDocument();
        mocks.refresh.mockClear();
        fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }));
        expect(mocks.refresh).toHaveBeenCalledOnce();
    });

    it('paginates the actual unread inbox independently and preserves failed-page scope', async () => {
        mocks.notifications.mockResolvedValueOnce({ items: [{ _id: 'older', title: 'Older unread alert', body: 'Recorded', createdAt: '2026-12-24' }], hasNext: true });
        const { rerender } = render(await NotificationsPage({ searchParams: Promise.resolve({ view: 'unread', page: '2' }) }));
        expect(mocks.notifications).toHaveBeenCalledWith('owner-a', 2, 'unread');
        expect(screen.getByText('Older unread alert')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Older page' })).toHaveAttribute('href', '/dashboard/notifications?view=unread&page=3');
        expect(screen.getByRole('link', { name: 'Newer page' })).toHaveAttribute('href', '/dashboard/notifications?view=unread');
        expect(screen.getByRole('link', { name: 'All alerts' })).toHaveAttribute('href', '/dashboard/notifications');
        mocks.notifications.mockRejectedValueOnce(new Error('private error'));
        rerender(await NotificationsPage({ searchParams: Promise.resolve({ view: 'unread', page: '3' }) }));
        mocks.refresh.mockClear();
        fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }));
        expect(mocks.refresh).toHaveBeenCalledOnce();
        expect(screen.queryByText('No unread in-app alerts')).not.toBeInTheDocument();
    });

    it('distinguishes a healthy empty unread inbox from an emptied later page', async () => {
        const { rerender } = render(await NotificationsPage({ searchParams: Promise.resolve({ view: 'unread' }) }));
        expect(screen.getByText('No unread in-app alerts')).toBeInTheDocument();
        rerender(await NotificationsPage({ searchParams: Promise.resolve({ view: 'unread', page: '2' }) }));
        expect(screen.getByText('No alerts on this page')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Newer page' })).toHaveAttribute('href', '/dashboard/notifications?view=unread');
    });

    it('failed saved-item removal is announced and does not refresh as if successful', async () => {
        mocks.removeSaved.mockResolvedValue({ ok: false, error: 'Try again later' });
        render(<SavedItemRemoveButton id="saved-a" name="Fixture college" />);
        fireEvent.click(screen.getByRole('button', { name: 'Remove Fixture college from saved items' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Try again later');
        expect(mocks.removeSaved).toHaveBeenCalledWith('saved-a');
        expect(mocks.refresh).not.toHaveBeenCalled();
    });

    it('booking confirmation blocks a past new slot and clears draft text when switching modes', async () => {
        render(<BookingActions bookingId="booking-a" expectedRevision={"a".repeat(64)} canModify canReview={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Request new time' }));
        fireEvent.change(screen.getByLabelText('Preferred new date and time'), { target: { value: '2000-01-01T10:00' } });
        fireEvent.submit(screen.getByRole('button', { name: 'Send time request' }).closest('form')!);
        expect(screen.getByRole('alert')).toHaveTextContent('Choose a valid future date and time.');
        expect(mocks.reschedule).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Cancel booking' }));
        expect(screen.getByLabelText('Reason (optional)')).toHaveValue('');
        fireEvent.submit(screen.getByRole('button', { name: 'Confirm cancellation' }).closest('form')!);
        await waitFor(() => expect(mocks.cancel).toHaveBeenCalledWith({ bookingId: 'booking-a', expectedRevision: 'a'.repeat(64), reason: 'No reason provided' }));
    });

    it('loading panels announce the current screen without synthetic activity numbers', () => {
        const { container } = render(<DashboardLoadingPanel label="your bookings" kind="rows" />);
        expect(screen.getByRole('status')).toHaveTextContent('Loading your bookings…');
        expect(container.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    });
});
