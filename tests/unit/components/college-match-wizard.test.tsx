// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CollegeMatchWizard } from '@/components/match/college-match-wizard';
import { EMPTY_MATCH_PREFERENCES, type MatchOptions } from '@/lib/college-match';

vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

const options: MatchOptions = {
    disciplines: [{ value: 'engineering', label: 'Engineering' }],
    states: [{ value: 'delhi', label: 'Delhi' }, { value: 'bihar', label: 'Bihar' }],
    cities: [
        { value: 'new-delhi', label: 'New Delhi', state: 'delhi', stateLabel: 'Delhi' },
        { value: 'patna', label: 'Patna', state: 'bihar', stateLabel: 'Bihar' },
    ],
    ownership: ['Government', 'Private'],
};

describe('CollegeMatchWizard', () => {
    it('keeps selections across steps, filters cities to selected state and submits all preferences', () => {
        const view = render(<CollegeMatchWizard options={options} initial={EMPTY_MATCH_PREFERENCES} submitted={false} />);
        fireEvent.change(screen.getByLabelText('Area of interest'), { target: { value: 'engineering' } });
        fireEvent.change(screen.getByLabelText(/Institution ownership/), { target: { value: 'Government' } });
        fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
        fireEvent.change(screen.getByLabelText('Preferred state'), { target: { value: 'delhi' } });
        const city = screen.getByLabelText(/Preferred city/);
        expect(within(city).queryByRole('option', { name: 'Patna' })).not.toBeInTheDocument();
        fireEvent.change(city, { target: { value: 'new-delhi' } });
        fireEvent.click(screen.getByRole('button', { name: /Continue/ }));
        fireEvent.change(screen.getByLabelText(/Maximum annual tuition/), { target: { value: '100000' } });
        const form = view.container.querySelector('form')!;
        const data = Object.fromEntries(new FormData(form).entries());
        expect(data).toMatchObject({
            run: '1', discipline: 'engineering', ownership: 'Government', state: 'delhi', city: 'new-delhi', budget: '100000',
        });
        expect(form).toHaveAttribute('action', '/college-match#match-results');
    });

    it('clears an incompatible selected city when the state changes', () => {
        render(<CollegeMatchWizard options={options} initial={{ ...EMPTY_MATCH_PREFERENCES, state: 'delhi', city: 'new-delhi' }} submitted={false} />);
        fireEvent.click(screen.getByRole('button', { name: /2 Location/ }));
        fireEvent.change(screen.getByLabelText('Preferred state'), { target: { value: 'bihar' } });
        expect(screen.getByLabelText(/Preferred city/)).toHaveValue('');
        expect(within(screen.getByLabelText(/Preferred city/)).getByRole('option', { name: 'Patna' })).toBeInTheDocument();
    });
});
