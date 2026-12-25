// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import { loanEnquiryStage } from '@/lib/finance/loan-enquiry-status';
const mock = vi.hoisted(() => ({ actor: vi.fn(), calculations: vi.fn(), enquiries: vi.fn(), refresh: vi.fn() }));
vi.mock('@/lib/auth/session', () => ({ requireAuthPage: mock.actor }));
vi.mock('@/services/finance.service', () => ({ listUserLoanCalculations: mock.calculations }));
vi.mock('@/services/loan-enquiry-history.service', () => ({ getOwnerLoanEnquiryHistory: mock.enquiries }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mock.refresh }) }));
import LoanHistoryPage from '@/app/(public)/dashboard/loans/page';

beforeEach(() => {
    vi.resetAllMocks();
    mock.actor.mockResolvedValue({ id: 'current-owner' });
    mock.calculations.mockResolvedValue([]);
    mock.enquiries.mockResolvedValue([]);
});

describe('student loan history separates estimates and recorded enquiries', () => {
    it('shows actual owner enquiry receipt/stage and never calls it an approved offer', async () => {
        mock.calculations.mockResolvedValue([{ _id: 'calc', loanAmount: 12000, emi: 1000, interestRate: 0, totalInterest: 0, processingFeePercent: 0, totalRepayment: 12000 }]);
        mock.enquiries.mockResolvedValue([{ id: 'receipt', reference: 'AS261234567', stage: loanEnquiryStage('converted'), createdAt: '2030-01-01T00:00:00Z', updatedAt: null }]);
        render(await LoanHistoryPage());
        expect(mock.calculations).toHaveBeenCalledWith('current-owner', 40);
        expect(mock.enquiries).toHaveBeenCalledWith('current-owner', 30);
        expect(screen.getByRole('heading', { name: 'My loan guidance enquiries' })).toBeInTheDocument();
        expect(screen.getByText('Reference AS261234567')).toBeInTheDocument();
        expect(screen.getByText('Team outcome recorded')).toBeInTheDocument();
        expect(screen.getByText(/No lender approval, rejection or payout is established/)).toBeInTheDocument();
        expect(screen.getByText(/not lender approval, eligibility, rejection or payment status/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Check counselling bookings' })).toHaveAttribute('href', '/dashboard/bookings');
    });

    it('preserves a healthy sibling section when the other source fails', async () => {
        mock.calculations.mockImplementationOnce(async () => { markReadFailure(); return []; });
        mock.enquiries.mockResolvedValue([{ id: 'receipt', reference: 'AS261234567', stage: loanEnquiryStage('new'), createdAt: null, updatedAt: null }]);
        render(await LoanHistoryPage());
        expect(screen.getByRole('heading', { name: 'Could not load saved loan calculations' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'No saved calculations' })).not.toBeInTheDocument();
        expect(screen.getByText('Reference AS261234567')).toBeInTheDocument();
    });

    it('failed enquiry read does not suggest no account enquiries exist', async () => {
        mock.enquiries.mockImplementationOnce(async () => { markReadFailure(); return []; });
        render(await LoanHistoryPage());
        expect(screen.getByRole('heading', { name: 'Could not load loan enquiries' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'No recorded account loan enquiries' })).not.toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'No saved calculations' })).toBeInTheDocument();
    });
});
