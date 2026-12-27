// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { AdmissionPlanner } from '@/components/planner/admission-planner';
import { encodePlannerBackup } from '@/lib/planner-backup';
import { createPlan, decodePlans, encodePlans, PLANNER_STORAGE_KEY } from '@/lib/admission-planner';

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

describe('planner cross-tab reliability', () => {
    it('does not overwrite unrelated additions or checkbox progress from another tab', async () => {
        const first = createPlan({ college: 'First', programme: '', targetDate: '' }, 'first');
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([first]));
        render(<AdmissionPlanner />);
        const card = await screen.findByRole('article', { name: 'First' });
        const other = createPlan({ college: 'Other', programme: '', targetDate: '' }, 'other');
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([{ ...first, completed: ['research'] }, other]));
        // A click before the storage notification must transform the latest persisted record.
        fireEvent.click(within(card).getByRole('checkbox', { name: /prepare required documents/i }));
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([
            { ...first, completed: ['research', 'documents'] }, other,
        ]);
    });

    it('does not delete concurrently updated work before a fresh confirmation', async () => {
        const first = createPlan({ college: 'First', programme: '', targetDate: '' }, 'first');
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([first]));
        render(<AdmissionPlanner />);
        const card = await screen.findByRole('article', { name: 'First' });
        fireEvent.click(within(card).getByRole('button', { name: 'Remove from planner' }));
        const latest = { ...first, status: 'offered' as const, completed: ['research' as const] };
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([latest]));
        fireEvent.click(within(card).getByRole('button', { name: 'Remove plan' }));
        expect(within(card).getByRole('alert')).toHaveTextContent('changed in another tab');
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([latest]);
        fireEvent.click(within(card).getByRole('button', { name: 'Remove from planner' }));
        fireEvent.click(within(card).getByRole('button', { name: 'Remove plan' }));
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([]);
        expect(screen.getByRole('heading', { name: 'My application plans' })).toHaveFocus();
    });

    it('rejects a stale detail edit and preserves the newer date', async () => {
        const first = createPlan({ college: 'First', programme: '', targetDate: '2028-01-01' }, 'first');
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([first]));
        render(<AdmissionPlanner />);
        const card = await screen.findByRole('article', { name: 'First' });
        fireEvent.click(within(card).getByRole('button', { name: 'Edit details' }));
        expect(within(card).getByLabelText('College or university')).toHaveFocus();
        fireEvent.change(within(card).getByLabelText('College or university'), { target: { value: 'Edited college' } });
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([{ ...first, targetDate: '2028-02-02' }]));
        fireEvent.click(within(card).getByRole('button', { name: 'Save details' }));
        expect(within(card).getByRole('alert')).toHaveTextContent('Details changed in another tab');
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([{ ...first, targetDate: '2028-02-02' }]);
    });

    it('does not acknowledge a duplicate added by another tab just before submit', async () => {
        render(<AdmissionPlanner />);
        const add = screen.getByRole('button', { name: /add to my plan/i });
        await waitFor(() => expect(add).toBeEnabled());
        fireEvent.change(screen.getByLabelText('College or university'), { target: { value: 'Same college' } });
        const duplicate = createPlan({ college: 'Same college', programme: '', targetDate: '' }, 'duplicate');
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([duplicate]));
        fireEvent.click(add);
        expect(screen.getByRole('alert')).toHaveTextContent('already on your plan');
        expect(screen.getByLabelText('College or university')).toHaveValue('Same college');
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([duplicate]);
    });
});

describe('portable planner backup integration', () => {
    it('previews without writing and merges missing plans into the latest browser records', async () => {
        const existing = createPlan({ college: 'Current college', programme: 'MBA', targetDate: '' }, 'existing');
        const added = { ...createPlan({ college: 'Imported college', programme: 'B.Tech', targetDate: '2030-01-01' }, 'imported'), status: 'applied' as const, completed: ['submit' as const] };
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([existing]));
        render(<AdmissionPlanner />);
        await screen.findByRole('article', { name: 'Current college' });
        const file = new File([encodePlannerBackup([{ ...existing, status: 'closed' }, added])], 'backup.json', { type: 'application/json' });
        fireEvent.change(screen.getByLabelText('Choose planner backup file'), { target: { files: [file] } });
        const confirm = await screen.findByRole('button', { name: 'Restore missing plans' });
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([existing]);
        // Another tab advances the existing plan and adds another before confirm.
        const latest = { ...existing, status: 'offered' as const, completed: ['research' as const] };
        const other = createPlan({ college: 'Other tab', programme: '', targetDate: '' }, 'other');
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([latest, other]));
        fireEvent.click(confirm);
        expect(await screen.findByRole('article', { name: 'Imported college' })).toBeInTheDocument();
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([latest, other, added]);
        expect(within(screen.getByRole('article', { name: 'Current college' })).getByLabelText('Application status')).toHaveValue('offered');
        expect(within(screen.getByRole('article', { name: 'Imported college' })).getByLabelText('Application status')).toHaveValue('applied');
    });
});

describe('planner application identity review', () => {
    const progressed = () => ({
        ...createPlan({ college: 'Reviewed college', programme: 'MBA', targetDate: '2030-01-01' }, 'reviewed'),
        status: 'applied' as const, completed: ['submit' as const, 'research' as const],
    });

    async function openEdit() {
        const first = progressed();
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([first]));
        render(<AdmissionPlanner />);
        const card = await screen.findByRole('article', { name: first.college });
        fireEvent.click(within(card).getByRole('button', { name: 'Edit details' }));
        return { first, card };
    }

    it('requires a fresh explicit choice before moving completed steps to another application', async () => {
        const { first, card } = await openEdit();
        const edit = within(card);
        fireEvent.change(edit.getByLabelText(/Programme \(optional\)/i), { target: { value: 'MCA' } });
        const keep = edit.getByRole('radio', { name: /corrects the name/i });
        const reset = edit.getByRole('radio', { name: /different application/i });
        expect(keep).not.toBeChecked();
        expect(reset).not.toBeChecked();
        expect(edit.getByText(/Current status: Applied; 2 checklist steps completed/)).toBeInTheDocument();
        fireEvent.click(edit.getByRole('button', { name: 'Save details' }));
        expect(edit.getByRole('alert')).toHaveTextContent('Choose whether to keep or reset');
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([first]);
        fireEvent.click(reset);
        fireEvent.change(edit.getByLabelText(/Programme \(optional\)/i), { target: { value: 'M.Tech' } });
        expect(reset).not.toBeChecked();
        fireEvent.click(reset);
        fireEvent.click(edit.getByRole('button', { name: 'Save details' }));
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([
            { ...first, programme: 'M.Tech', status: 'planning', completed: [] },
        ]);
    });

    it('preserves progress only on an explicit correction and leaves date-only edits unblocked', async () => {
        const { first, card } = await openEdit();
        const edit = within(card);
        fireEvent.change(edit.getByLabelText(/Personal target date/i), { target: { value: '2030-02-01' } });
        expect(edit.queryByRole('radio')).not.toBeInTheDocument();
        fireEvent.click(edit.getByRole('button', { name: 'Save details' }));
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([{ ...first, targetDate: '2030-02-01' }]);
        fireEvent.click(edit.getByRole('button', { name: 'Edit details' }));
        fireEvent.change(edit.getByLabelText('College or university'), { target: { value: 'Corrected college' } });
        fireEvent.click(edit.getByRole('radio', { name: /corrects the name/i }));
        fireEvent.click(edit.getByRole('button', { name: 'Save details' }));
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([
            { ...first, college: 'Corrected college', targetDate: '2030-02-01' },
        ]);
    });

    it('rejects clearing progress advanced in another tab after the edit opened', async () => {
        const { first, card } = await openEdit();
        const edit = within(card);
        fireEvent.change(edit.getByLabelText('College or university'), { target: { value: 'Different college' } });
        fireEvent.click(edit.getByRole('radio', { name: /different application/i }));
        const updated = { ...first, status: 'offered' as const, completed: [...first.completed, 'funding' as const] };
        window.localStorage.setItem(PLANNER_STORAGE_KEY, encodePlans([updated]));
        fireEvent.click(edit.getByRole('button', { name: 'Save details' }));
        expect(edit.getByRole('alert')).toHaveTextContent('Application progress changed while editing');
        expect(decodePlans(window.localStorage.getItem(PLANNER_STORAGE_KEY))).toEqual([updated]);
    });
});
