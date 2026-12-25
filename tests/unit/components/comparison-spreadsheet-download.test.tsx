// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockDownload = vi.hoisted(() => vi.fn());
vi.mock('@/lib/public-comparison-spreadsheet', async importOriginal => {
    const original = await importOriginal<typeof import('@/lib/public-comparison-spreadsheet')>();
    return { ...original, downloadPublicComparisonSpreadsheet: mockDownload };
});
import { ComparisonSpreadsheetDownload } from '@/components/colleges/comparison-spreadsheet-download';
import type { PublicComparisonSpreadsheet } from '@/lib/public-comparison-spreadsheet';

const snapshot: PublicComparisonSpreadsheet = {
    colleges: [{ name: 'College one', slug: 'college-one', sourceStatus: 'source-recorded' }],
    metrics: [
        { group: 'Fees', label: 'Listed annual fee (from)', unit: 'INR', interpretation: 'Verify precise fees', values: [null] },
        { group: 'Ranking & rating', label: 'Reviews recorded', unit: 'Count', interpretation: 'Recorded review count', values: [0] },
    ],
};

beforeEach(() => vi.resetAllMocks());
describe('share-safe comparison download control', () => {
    it('does not generate a file until the explicit click and explains what is excluded', () => {
        render(<ComparisonSpreadsheetDownload snapshot={snapshot}/>);
        expect(screen.getByText(/Free-form source notes, personal worksheet notes and internal or share IDs are excluded/)).toBeInTheDocument();
        expect(screen.getByText(/1 of 2 supported metric rows/)).toBeInTheDocument();
        expect(mockDownload).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Download public CSV' }));
        expect(mockDownload).toHaveBeenCalledExactlyOnceWith(snapshot);
        expect(screen.getByRole('status')).toHaveTextContent('download prepared');
    });
    it('offers PDF/print fallback instead of claiming success on browser failure', () => {
        mockDownload.mockImplementation(() => { throw new Error('Unavailable'); });
        render(<ComparisonSpreadsheetDownload snapshot={snapshot}/>);
        fireEvent.click(screen.getByRole('button', { name: 'Download public CSV' }));
        expect(screen.getByRole('alert')).toHaveTextContent('Try the PDF or print option');
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
    });
    it('does not render an export action for an empty public shortlist', () => {
        render(<ComparisonSpreadsheetDownload snapshot={{ colleges: [], metrics: [] }}/>);
        expect(screen.queryByRole('button', { name: 'Download public CSV' })).not.toBeInTheDocument();
    });
});
