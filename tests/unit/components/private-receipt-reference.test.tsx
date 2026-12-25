// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrivateReceiptReference } from '@/components/forms/private-receipt-reference';

afterEach(() => vi.unstubAllGlobals());
describe('private local reference copy', () => {
    it('copies only the reference after an explicit click', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
        render(<PrivateReceiptReference reference="BK261234567" />);
        expect(screen.getByLabelText('Your reference')).toHaveValue('BK261234567');
        expect(writeText).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Copy reference' }));
        expect(await screen.findByText('Reference copied.')).toBeInTheDocument();
        expect(writeText).toHaveBeenCalledWith('BK261234567');
    });
    it('leaves a selectable reference when clipboard is denied', async () => {
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } });
        render(<PrivateReceiptReference reference="AS261234567" />);
        fireEvent.click(screen.getByRole('button', { name: 'Copy reference' }));
        expect(await screen.findByText(/Copy is unavailable/)).toBeInTheDocument();
        expect(screen.getByLabelText('Your reference')).toHaveValue('AS261234567');
    });
});
