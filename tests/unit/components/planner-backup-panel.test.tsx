// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PlannerBackupPanel } from '@/components/planner/planner-backup-panel';
import { createPlan } from '@/lib/admission-planner';
import { encodePlannerBackup, mergePlannerBackup } from '@/lib/planner-backup';

const existing = createPlan({ college: 'College A', programme: 'B.Tech', targetDate: '' }, 'a');
const fresh = { ...createPlan({ college: 'College B', programme: 'B.Tech', targetDate: '2030-01-01' }, 'b'), status: 'applied' as const };
const backup = () => new File([encodePlannerBackup([existing, fresh])], 'backup.json', { type: 'application/json' });

describe('explicit local backup restore UI', () => {
    it('reads the selected file locally, previews duplicate/new counts, and restores only on explicit confirmation', async () => {
        const restore = vi.fn(incoming => mergePlannerBackup([existing], incoming));
        const fetchSpy = vi.spyOn(globalThis, 'fetch');
        render(<PlannerBackupPanel items={[existing]} storageAvailable getLatest={() => [existing]} onRestore={restore} />);
        const field = screen.getByLabelText('Choose planner backup file');
        fireEvent.change(field, { target: { files: [backup()] } });
        expect(await screen.findByRole('heading', { name: 'Review backup before restoring' })).toBeInTheDocument();
        expect(screen.getByText(/1 new; 1 already in your browser/)).toBeInTheDocument();
        expect(restore).not.toHaveBeenCalled();
        await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Restore missing plans' })); });
        expect(screen.getByRole('status')).toHaveTextContent('1 plan added; 1 existing plan kept unchanged.');
        expect(restore).toHaveBeenCalledExactlyOnceWith([existing, fresh]);
        expect(fetchSpy).not.toHaveBeenCalled();
        fetchSpy.mockRestore();
    });

    it('shows invalid file and cancel without any mutation, with session-only guidance', async () => {
        const restore = vi.fn();
        render(<PlannerBackupPanel items={[]} storageAvailable={false} getLatest={() => []} onRestore={restore} />);
        expect(screen.getByText(/Download a backup before closing or reloading/)).toBeInTheDocument();
        const field = screen.getByLabelText('Choose planner backup file');
        fireEvent.change(field, { target: { files: [new File(['invalid'], 'invalid.json')] } });
        expect(await screen.findByRole('alert')).toHaveTextContent('No plans changed');
        fireEvent.change(field, { target: { files: [backup()] } });
        expect(await screen.findByRole('heading', { name: 'Review backup before restoring' })).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Cancel restore' }));
        await waitFor(() => expect(screen.queryByRole('heading', { name: 'Review backup before restoring' })).not.toBeInTheDocument());
        expect(restore).not.toHaveBeenCalled();
    });

    it('rechecks current records on confirmation and explains a new conflict without claiming success', async () => {
        const restore = vi.fn(() => ({ ok: false as const, error: 'Current plans changed; no plans changed.' }));
        render(<PlannerBackupPanel items={[]} storageAvailable getLatest={() => []} onRestore={restore} />);
        fireEvent.change(screen.getByLabelText('Choose planner backup file'), { target: { files: [backup()] } });
        const button = await screen.findByRole('button', { name: 'Restore missing plans' });
        fireEvent.click(button);
        expect(await screen.findByRole('alert')).toHaveTextContent('Current plans changed');
        expect(screen.getByRole('heading', { name: 'Review backup before restoring' })).toBeInTheDocument();
    });
});
