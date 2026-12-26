// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EducationCostPlanner } from '@/components/finance/education-cost-planner';

function year(index: number) { return within(screen.getByRole('article', { name: `Study year ${index}` })); }
function enter(index: number, label: string, value: string) { fireEvent.change(year(index).getByLabelText(label), { target: { value } }); }
const labels = ['Tuition and compulsory academic fees (₹)', 'Hostel or rent (₹)', 'Food, utilities and living expenses (₹)', 'Books, travel and other study costs (₹)', 'One-time non-refundable costs (₹)', 'Confirmed scholarship or grant (₹)', 'Other funds available this year (₹)'];
afterEach(() => vi.restoreAllMocks());

describe('local student education costs planner', () => {
    it('makes unknowns clear, accepts only explicit zero, and rejects negative or incomplete totals without network/storage', () => {
        const fetch = vi.spyOn(globalThis, 'fetch');
        const store = vi.spyOn(Storage.prototype, 'setItem');
        render(<EducationCostPlanner />);
        expect(screen.getByRole('status')).toHaveTextContent('7 amounts still unknown');
        expect(screen.getByRole('button', { name: 'Download cost plan (.csv)' })).toBeDisabled();
        enter(1, labels[0]!, '125.25');
        expect(screen.getByText(/₹125.25 known cost subtotal; incomplete/)).toBeInTheDocument();
        for (const label of labels.slice(1)) enter(1, label, '0');
        expect(screen.getByRole('status')).toHaveTextContent('All amounts entered');
        expect(within(screen.getByRole('region', { name: 'Your education cost picture' })).getAllByText('₹125.25')).toHaveLength(2);
        enter(1, labels[2]!, '-1');
        expect(year(1).getByLabelText(labels[2]!)).toHaveAttribute('aria-invalid', 'true');
        expect(year(1).getByRole('alert')).toHaveTextContent(/up to 2 decimal places/);
        expect(screen.getByRole('button', { name: 'Download cost plan (.csv)' })).toBeDisabled();
        expect(fetch).not.toHaveBeenCalled();
        expect(store).not.toHaveBeenCalled();
    });

    it('adds independent years with no copied fees or aid, confirms deletion of entered amounts and preserves prior year', () => {
        render(<EducationCostPlanner />);
        enter(1, labels[0]!, '1200');
        fireEvent.click(screen.getByRole('button', { name: 'Add study year' }));
        expect(year(2).getByLabelText(labels[0]!)).toHaveValue('');
        expect(year(2).getByLabelText(labels[5]!)).toHaveValue('');
        enter(2, labels[0]!, '1400');
        fireEvent.click(screen.getByRole('button', { name: 'Remove year 2' }));
        expect(screen.getByText('Remove the entered amounts for study year 2?')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Keep year' }));
        expect(year(2).getByLabelText(labels[0]!)).toHaveValue('1400');
        fireEvent.click(screen.getByRole('button', { name: 'Remove year 2' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm remove year' }));
        expect(screen.queryByRole('article', { name: 'Study year 2' })).not.toBeInTheDocument();
        expect(year(1).getByLabelText(labels[0]!)).toHaveValue('1200');
    });

    it('explicitly offers a local partial CSV copy, without requesting a remote save', () => {
        vi.useFakeTimers();
        const originalCreate = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
        const originalRevoke = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
        const create = vi.fn(() => 'blob:local-costs'), revoke = vi.fn();
        try {
            Object.defineProperty(URL, 'createObjectURL', { value: create, configurable: true });
            Object.defineProperty(URL, 'revokeObjectURL', { value: revoke, configurable: true });
            const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
            const fetch = vi.spyOn(globalThis, 'fetch');
            render(<EducationCostPlanner />);
            enter(1, labels[0]!, '1000');
            fireEvent.click(screen.getByRole('button', { name: 'Download cost plan (.csv)' }));
            expect(create).toHaveBeenCalledExactlyOnceWith(expect.any(Blob));
            expect(click).toHaveBeenCalledOnce();
            expect(screen.getByText('Local CSV download requested. No information was uploaded.')).toBeInTheDocument();
            expect(fetch).not.toHaveBeenCalled();
            vi.runAllTimers();
            expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:local-costs');
        } finally {
            if (originalCreate) Object.defineProperty(URL, 'createObjectURL', originalCreate);
            else Reflect.deleteProperty(URL, 'createObjectURL');
            if (originalRevoke) Object.defineProperty(URL, 'revokeObjectURL', originalRevoke);
            else Reflect.deleteProperty(URL, 'revokeObjectURL');
            vi.useRealTimers();
        }
    });
});
