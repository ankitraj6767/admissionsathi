// @vitest-environment jsdom
import { render, screen, within, fireEvent, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ScholarshipFinderBoard } from '@/components/scholarship-finder/scholarship-finder-board';
import { loadScholarshipFinderData } from '@/lib/scholarship-finder-data';
const data = loadScholarshipFinderData();
const now = Date.parse('2026-12-26T12:00:00+05:30');
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe('scholarship explorer', () => {
    it('filters locally, never saves or sends a selection, and resets', () => {
        const fetch = vi.fn();
        vi.stubGlobal('fetch', fetch);
        const storage = vi.spyOn(Storage.prototype, 'setItem');
        render(<ScholarshipFinderBoard data={data} initialNow={now} />);
        expect(screen.getByRole('status')).toHaveTextContent('10 of 10 reviewed schemes');
        fireEvent.change(screen.getByLabelText('Study stage'), { target: { value: 'Diploma' } });
        fireEvent.change(screen.getByLabelText('Scheme focus'), { target: { value: 'pwd' } });
        expect(screen.getByRole('status')).toHaveTextContent('2 of 10 reviewed schemes');
        expect(screen.getByRole('heading', { name: /AICTE Saksham/ })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Documented region'), { target: { value: 'north-east' } });
        expect(screen.getByText(/does not mean you cannot receive funding/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Show all reviewed schemes' }));
        expect(screen.getByRole('status')).toHaveTextContent('10 of 10');
        expect(fetch).not.toHaveBeenCalled();
        expect(storage).not.toHaveBeenCalled();
        expect(screen.queryByLabelText(/income amount|your income|your identity/i)).not.toBeInTheDocument();
    });
    it('shows exact published dates, eligibility summaries and source caveats without guarantees', () => {
        render(<ScholarshipFinderBoard data={data} initialNow={now} />);
        fireEvent.change(screen.getByLabelText('Scheme focus'), { target: { value: 'sc' } });
        const card = screen.getByRole('article');
        expect(within(card).getByText('Past listed closing date')).toBeInTheDocument();
        expect(within(card).getByText('11 Dec 2026')).toHaveAttribute('datetime', '2026-12-11');
        expect(within(card).getByText(/Current-rule verification needed/)).toBeInTheDocument();
        expect(within(card).getByText(/no closing time is stated/)).toBeInTheDocument();
        const guideline = within(card).getByRole('link', { name: /Read official guideline 1/ });
        expect(guideline).toHaveAttribute('href', 'https://socialjustice.gov.in/schemes/27');
        expect(guideline).toHaveAttribute('referrerpolicy', 'no-referrer');
        expect(within(card).getByRole('link', { name: /Open National Scholarship Portal/ })).toHaveAttribute('href', 'https://scholarships.gov.in/Students');
    });
});
