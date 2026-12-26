// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }), useSearchParams: () => new URLSearchParams() }));
vi.mock('@/actions/admin/lead.actions', () => ({ updateLeadWorkflowAction: vi.fn(), bulkUpdateLeadsAction: vi.fn() }));
import { LeadBoard, type BoardLead } from '@/components/admin/lead-board';
import { LeadTable } from '@/components/admin/lead-table';

const base: BoardLead = { _id: 'one', reference: 'AS-OWN', name: 'Withdrawn Student', phone: '9876543210', source: 'loan_enquiry', status: 'closed', priority: 'medium', createdAt: '2026-12-25', ownerWithdrawnAt: '2026-12-26' };
const live = { ...base, _id: 'two', name: 'Active Student', status: 'new', ownerWithdrawnAt: undefined };
describe('staff history distinguishes a withdrawn loan enquiry and disables outreach controls', () => {
    it('keeps history on the board without drag, dial or assignment/stage buttons for the withdrawn row', () => {
        render(<LeadBoard columns={[{ status: 'closed', total: 1, items: [base] }, { status: 'new', total: 1, items: [live] }]} counsellors={[]} canUpdate canAssign />);
        const old = screen.getByRole('link', { name: /Withdrawn Student/ }).closest('article')!;
        expect(old).toHaveAttribute('draggable', 'false');
        expect(within(old).getByText(/Withdrawn by owner/)).toBeInTheDocument();
        expect(within(old).queryByRole('link', { name: '9876543210' })).not.toBeInTheDocument();
        expect(within(old).queryByRole('combobox')).not.toBeInTheDocument();
        const active = screen.getByRole('link', { name: /Active Student/ }).closest('article')!;
        expect(within(active).getByRole('link', { name: '9876543210' })).toBeInTheDocument();
        expect(within(active).getAllByRole('combobox')).toHaveLength(2);
    });
    it('does not allow selecting withdrawn history for bulk workflow changes', () => {
        render(<LeadTable rows={[base, live]} page={1} totalPages={1} total={2} pageSize={24} counsellors={[]} canUpdate canAssign />);
        expect(screen.getByRole('checkbox', { name: 'Select Withdrawn Student' })).toBeDisabled();
        expect(screen.getByRole('checkbox', { name: 'Select Active Student' })).toBeEnabled();
        expect(screen.getByText('Withdrawn by owner')).toBeInTheDocument();
    });
});
