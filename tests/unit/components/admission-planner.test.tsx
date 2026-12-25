// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AdmissionPlanner } from '@/components/planner/admission-planner';
import { PLANNER_STORAGE_KEY } from '@/lib/admission-planner';

beforeEach(() => window.localStorage.removeItem(PLANNER_STORAGE_KEY));

describe('AdmissionPlanner', () => {
    it('adds a college, records checklist progress and restores the plan on reload', async () => {
        const first = render(<AdmissionPlanner />);
        const add = screen.getByRole('button', { name: /add to my plan/i });
        await waitFor(() => expect(add).toBeEnabled());
        fireEvent.change(screen.getByLabelText('College or university'), { target: { value: 'Test college' } });
        fireEvent.change(screen.getByLabelText(/programme/i), { target: { value: 'MBA' } });
        fireEvent.click(add);

        const card = screen.getByRole('article', { name: 'Test college' });
        fireEvent.click(within(card).getByRole('checkbox', { name: /prepare required documents/i }));
        fireEvent.change(within(card).getByLabelText('Application status'), { target: { value: 'applied' } });
        expect(within(card).getByText('1/7 · 14%')).toBeInTheDocument();
        await waitFor(() => expect(window.localStorage.getItem(PLANNER_STORAGE_KEY)).toContain('"documents"'));

        first.unmount();
        render(<AdmissionPlanner />);
        const restored = await screen.findByRole('article', { name: 'Test college' });
        expect(within(restored).getByRole('checkbox', { name: /prepare required documents/i })).toBeChecked();
        expect(within(restored).getByLabelText('Application status')).toHaveValue('applied');
        expect(within(restored).getByText('MBA')).toBeInTheDocument();
    });

    it('asks before removing a plan and allows cancellation', async () => {
        render(<AdmissionPlanner />);
        const add = screen.getByRole('button', { name: /add to my plan/i });
        await waitFor(() => expect(add).toBeEnabled());
        fireEvent.change(screen.getByLabelText('College or university'), { target: { value: 'Test college' } });
        fireEvent.click(add);
        const card = screen.getByRole('article', { name: 'Test college' });
        fireEvent.click(within(card).getByRole('button', { name: 'Remove from planner' }));
        fireEvent.click(within(card).getByRole('button', { name: 'Keep it' }));
        expect(card).toBeInTheDocument();
        fireEvent.click(within(card).getByRole('button', { name: 'Remove from planner' }));
        fireEvent.click(within(card).getByRole('button', { name: 'Remove plan' }));
        expect(screen.queryByRole('article')).not.toBeInTheDocument();
    });

    it('does not overwrite malformed stored data', async () => {
        window.localStorage.setItem(PLANNER_STORAGE_KEY, '{"version":99}');
        render(<AdmissionPlanner />);
        expect(await screen.findByRole('alert')).toHaveTextContent(/storage is unavailable or could not be read/i);
        expect(window.localStorage.getItem(PLANNER_STORAGE_KEY)).toBe('{"version":99}');
    });
});
