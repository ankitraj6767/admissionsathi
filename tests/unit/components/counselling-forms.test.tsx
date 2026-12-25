// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { BookingForm } from '@/components/counselling/booking-form';
import { CounsellingForm } from '@/components/forms/counselling-form';

const mocks = vi.hoisted(() => ({ book: vi.fn(), lead: vi.fn() }));
vi.mock('@/actions/counselling.actions', () => ({ createBookingAction: mocks.book }));
vi.mock('@/actions/lead.actions', () => ({ submitLeadAction: mocks.lead }));
vi.mock('@/lib/analytics/client', () => ({ track: vi.fn(), captureUtm: () => ({}) }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children }: {href: string; children: React.ReactNode}) => <a href={href}>{children}</a> }));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));

const bookingProps = {
    slots: [{ iso: '2099-12-28T04:30:00.000Z', dayLabel: 'Mon, 28 Dec', label: '10:00 am' }],
    courses: [], states: [], consentText: 'I agree to be contacted.',
};
function fillContact() {
    fireEvent.change(screen.getByLabelText(/your name/i), { target: { value: 'Test Student' } });
    fireEvent.change(screen.getByLabelText(/mobile number/i), { target: { value: '9876543210' } });
    fireEvent.click(screen.getByRole('checkbox'));
}

beforeEach(() => vi.resetAllMocks());

describe('public counselling forms', () => {
    it('requires an explicit preferred slot and labels generic times as suggestions', async () => {
        render(<BookingForm {...bookingProps} />);
        const slot = screen.getByRole('button', { name: /Mon, 28 Dec at 10:00 am IST/i });
        expect(slot).toHaveAttribute('aria-pressed', 'false');
        expect(screen.getByText(/not live counsellor availability/i)).toBeInTheDocument();
        fillContact();
        fireEvent.click(screen.getByRole('button', { name: 'Request free session' }));
        await screen.findByText('Choose a slot');
        expect(mocks.book).not.toHaveBeenCalled();
        await waitFor(() => expect(slot).toHaveFocus());
    });

    it('shows request reference and India-local time, never a placeholder meeting link', async () => {
        mocks.book.mockResolvedValue({ ok: true, data: { reference: 'REQ123', scheduledAt: bookingProps.slots[0].iso, status: 'requested', meetingLink: 'https://meet.example.org/admission-sathi' } });
        render(<BookingForm {...bookingProps} />);
        fillContact();
        fireEvent.click(screen.getByRole('button', { name: /Mon, 28 Dec at 10:00 am IST/i }));
        fireEvent.click(screen.getByRole('button', { name: 'Request free session' }));
        expect(await screen.findByText('Booking request received')).toBeInTheDocument();
        expect(screen.getByText(/Requested time:/i)).toHaveTextContent(/10:00.*IST/i);
        expect(screen.getByLabelText('Your reference')).toHaveValue('REQ123');
        expect(screen.getByRole('button', { name: 'Copy reference' })).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /meeting/i })).not.toBeInTheDocument();
        await waitFor(() => expect(screen.getByRole('status')).toHaveFocus());
        expect(mocks.book.mock.calls[0][0].idempotencyKey).toMatch(/^bk_/);
    });

    it('only offers the named counsellor’s supported student modes', async () => {
        render(<BookingForm {...bookingProps} counsellorSlug="named" counsellorName="Named counsellor" sessionModes={['Phone Call']} />);
        const mode = screen.getByLabelText('Mode');
        expect(mode).toHaveValue('Phone Call');
        expect(screen.queryByRole('option', { name: 'Video call' })).not.toBeInTheDocument();
        expect(screen.getByRole('option', { name: 'Phone call' })).toBeInTheDocument();
    });

    it('links out instead of promising a booking without named calendar hours', () => {
        render(<BookingForm {...bookingProps} slots={[]} counsellorSlug="counsellor" counsellorName="Counsellor" />);
        expect(screen.getByRole('button', {name: 'Request free session'})).toBeDisabled();
        expect(screen.getByRole('link', {name: 'View general request times'})).toHaveAttribute('href', '/book-counselling');
    });

    it('gives separate field IDs to multiple callback forms and links inline errors', async () => {
        render(<><CounsellingForm title="First" courses={[]} consentText="Consent" /><CounsellingForm title="Second" courses={[]} consentText="Consent" /></>);
        const names = screen.getAllByLabelText(/your name/i);
        expect(names[0].id).not.toBe(names[1].id);
        fireEvent.click(screen.getAllByRole('button', {name: 'Request counselling'})[0]);
        await waitFor(() => expect(names[0]).toHaveAttribute('aria-invalid', 'true'));
        const description = names[0].getAttribute('aria-describedby');
        expect(document.getElementById(description!)).toHaveTextContent('Enter your full name');
        expect(mocks.lead).not.toHaveBeenCalled();
    });

    it('preserves callback key for retry and renews it for an explicit new request', async () => {
        mocks.lead.mockRejectedValueOnce(new Error('network')).mockResolvedValue({ok:true,data:{reference:'LEAD123', message:'Unverified promised callback'}});
        render(<CounsellingForm title="Guidance" courses={[]} consentText="Consent" />);
        fillContact();
        fireEvent.click(screen.getByRole('button', { name:'Request counselling' }));
        await screen.findByText(/Unable to confirm receipt/);
        expect(screen.getByLabelText(/your name/i)).toHaveValue('Test Student');
        fireEvent.click(screen.getByRole('button', { name:'Request counselling' }));
        expect(await screen.findByText('Request received')).toBeInTheDocument();
        expect(mocks.lead.mock.calls[0][0].idempotencyKey).toEqual(mocks.lead.mock.calls[1][0].idempotencyKey);
        expect(screen.getByText(/session has not been booked/i)).toBeInTheDocument();
        expect(screen.queryByText('Unverified promised callback')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name:'Submit another request' }));
        fillContact();
        fireEvent.click(screen.getByRole('button', { name:'Request counselling' }));
        await screen.findByText('Request received');
        expect(mocks.lead.mock.calls[2][0].idempotencyKey).not.toEqual(mocks.lead.mock.calls[1][0].idempotencyKey);
    });
});
