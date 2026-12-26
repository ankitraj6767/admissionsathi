// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import { loanEnquiryStage } from '@/lib/finance/loan-enquiry-status';
const mock = vi.hoisted(() => ({ actor: vi.fn(), calculations: vi.fn(), enquiries: vi.fn(), refresh: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requireAuthPage: mock.actor }));
vi.mock('@/db/repositories/owner-loan-calculation-page.repository', () => ({ readOwnerLoanCalculationPage: mock.calculations }));
vi.mock('@/actions/loan-enquiry.actions', () => ({ withdrawLoanEnquiryAction: vi.fn() }));
vi.mock('@/services/loan-enquiry-history.service', () => ({ getOwnerLoanEnquiryPage: mock.enquiries }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mock.refresh }) }));
import LoanHistoryPage from '@/app/(public)/dashboard/loans/page';

beforeEach(() => {
    vi.resetAllMocks();
    mock.actor.mockResolvedValue({ id: 'current-owner' });
    mock.calculations.mockResolvedValue({ items: [], hasNext: false });
    mock.enquiries.mockResolvedValue({ items: [], hasNext: false });
});

describe('student loan history separates estimates and recorded enquiries', () => {
    it('shows actual owner enquiry receipt/stage and never calls it an approved offer', async () => {
        mock.calculations.mockResolvedValue({ items: [{ _id: 'calc', loanAmount: 12000, emi: 1000, interestRate: 0, totalInterest: 0, processingFeePercent: 0, totalRepayment: 12000 }], hasNext: false });
        mock.enquiries.mockResolvedValue({ items: [{ id: 'receipt', reference: 'AS261234567', stage: loanEnquiryStage('converted'), createdAt: '2030-01-01T00:00:00Z', updatedAt: null }], hasNext: false });
        render(await LoanHistoryPage());
        expect(mock.calculations).toHaveBeenCalledWith('current-owner', 1);
        expect(mock.enquiries).toHaveBeenCalledWith('current-owner', 1);
        expect(screen.getByRole('heading', { name: 'My loan guidance enquiries' })).toBeInTheDocument();
        expect(screen.getByText('Reference AS261234567')).toBeInTheDocument();
        expect(screen.getByText('Team outcome recorded')).toBeInTheDocument();
        expect(screen.getByText(/No lender approval, rejection or payout is established/)).toBeInTheDocument();
        expect(screen.getByText(/not lender approval, eligibility, rejection or payment status/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Check counselling bookings' })).toHaveAttribute('href', '/dashboard/bookings');
    });

    it('preserves a healthy sibling section when the other source fails', async () => {
        mock.calculations.mockImplementationOnce(async () => { markReadFailure(); return { items: [], hasNext: false }; });
        mock.enquiries.mockResolvedValue({ items: [{ id: 'receipt', reference: 'AS261234567', stage: loanEnquiryStage('new'), createdAt: null, updatedAt: null }], hasNext: false });
        render(await LoanHistoryPage());
        expect(screen.getByRole('heading', { name: 'Could not load saved loan calculations' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'No saved calculations' })).not.toBeInTheDocument();
        expect(screen.getByText('Reference AS261234567')).toBeInTheDocument();
    });

    it('failed enquiry read does not suggest no account enquiries exist', async () => {
        mock.enquiries.mockImplementationOnce(async () => { markReadFailure(); return { items: [], hasNext: false }; });
        render(await LoanHistoryPage());
        expect(screen.getByRole('heading', { name: 'Could not load loan enquiries' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'No recorded account loan enquiries' })).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'No saved calculations' })).toBeInTheDocument();
    });
    it('keeps separate pagination for both histories and preserves exact owner withdrawal display', async () => {
        mock.calculations.mockResolvedValue({ items: [{ _id: 'private-calc-id', loanAmount: 345678, emi: 1000 }], hasNext: true });
        mock.enquiries.mockResolvedValue({ items: [{ id: 'private-enquiry-id', reference: 'AS261234567', stage: loanEnquiryStage('new'), withdrawalRevision: 'a'.repeat(64) }], hasNext: true });
        const { container } = render(await LoanHistoryPage({ searchParams: Promise.resolve({ scenarios:'2', enquiries:'3' }) }));
        expect(mock.calculations).toHaveBeenCalledWith('current-owner', 2);
        expect(mock.enquiries).toHaveBeenCalledWith('current-owner', 3);
        const scenarioNav = screen.getByRole('navigation', { name: 'Loan scenario pages' });
        const enquiryNav = screen.getByRole('navigation', { name: 'Loan enquiry pages' });
        expect(within(scenarioNav).getByRole('link', { name: 'Older scenario page' })).toHaveAttribute('href', '/dashboard/loans?scenarios=3&enquiries=3#loan-scenarios');
        expect(within(enquiryNav).getByRole('link', { name: 'Newer enquiry page' })).toHaveAttribute('href', '/dashboard/loans?scenarios=2&enquiries=2#loan-enquiries');
        expect(screen.getByRole('button', { name: 'Withdraw guidance enquiry' })).toBeInTheDocument();
        for (const a of container.querySelectorAll('a')) for (const secret of ['private-calc-id','private-enquiry-id','345678','AS261234567']) expect(a.href).not.toContain(secret);
    });

    it('distinguishes later empty pages from no account records and retries failed current state', async () => {
        const { rerender } = render(await LoanHistoryPage({ searchParams: Promise.resolve({ scenarios:'2', enquiries:'5' }) }));
        expect(screen.getByRole('heading', { name: 'No saved scenarios on this page' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'No loan enquiries on this page' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Newest scenarios' })).toHaveAttribute('href','/dashboard/loans?enquiries=5#loan-scenarios');
        mock.enquiries.mockRejectedValueOnce(new Error('private outage'));
        rerender(await LoanHistoryPage({ searchParams: Promise.resolve({ scenarios:'2', enquiries:'5' }) }));
        expect(screen.getByRole('heading', { name: 'Could not load loan enquiries' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'No loan enquiries on this page' })).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }));
        expect(mock.refresh).toHaveBeenCalledOnce();
    });
});
