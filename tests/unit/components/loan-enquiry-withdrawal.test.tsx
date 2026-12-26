// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ withdraw: vi.fn(), refresh: vi.fn() }));
vi.mock('@/actions/loan-enquiry.actions', () => ({ withdrawLoanEnquiryAction: m.withdraw }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: m.refresh }) }));
import { LoanEnquiryWithdrawal } from '@/components/dashboard/loan-enquiry-withdrawal';

describe('explicit internal loan guidance withdrawal', () => {
    it('requires express confirmation, states exclusions and does not make any action on keep', async () => {
        m.withdraw.mockClear();
        render(<LoanEnquiryWithdrawal enquiryId="one" revision={'a'.repeat(64)} />);
        fireEvent.click(screen.getByRole('button', { name: 'Withdraw guidance enquiry' }));
        expect(screen.getByText(/does not cancel any lender application, existing counselling booking/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Keep enquiry' }));
        expect(m.withdraw).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Withdraw guidance enquiry' }));
        m.withdraw.mockResolvedValueOnce({ ok: true });
        await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Confirm withdrawal' })));
        expect(m.withdraw).toHaveBeenCalledExactlyOnceWith({ enquiryId: 'one', expectedRevision: 'a'.repeat(64) });
        expect(screen.getByRole('status')).toHaveTextContent('internal guidance enquiry was withdrawn');
        expect(m.refresh).toHaveBeenCalled();
    });
    it('blocks a confirmation from operating on a changed current revision', () => {
        m.withdraw.mockClear();
        const { rerender } = render(<LoanEnquiryWithdrawal enquiryId="one" revision={'a'.repeat(64)} />);
        fireEvent.click(screen.getByRole('button', { name: 'Withdraw guidance enquiry' }));
        rerender(<LoanEnquiryWithdrawal enquiryId="one" revision={'b'.repeat(64)} />);
        expect(screen.getByRole('alert')).toHaveTextContent('Enquiry details changed');
        expect(screen.getByRole('button', { name: 'Confirm withdrawal' })).toBeDisabled();
        expect(m.withdraw).not.toHaveBeenCalled();
    });
});
