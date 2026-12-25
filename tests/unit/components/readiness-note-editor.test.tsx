// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({ save: vi.fn(), refresh: vi.fn() }));
vi.mock('@/actions/application-readiness.actions', () => ({ saveReadinessNoteAction: mocked.save }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: mocked.refresh }) }));
import { ReadinessNoteEditor } from '@/components/dashboard/readiness-note-editor';

beforeEach(() => vi.resetAllMocks());
describe('private next step editor', () => {
    it('preserves the legacy value and disables save until explicitly edited, then uses the latest revision', async () => {
        mocked.save.mockResolvedValueOnce({ ok: true, data: { note: 'Updated', revision: 'r2' } }).mockResolvedValueOnce({ ok: true, data: { note: 'Next', revision: 'r3' } });
        render(<ReadinessNoteEditor savedId="saved" note="  Legacy note  " revision="r1"/>);
        const textarea = screen.getByRole('textbox', { name: 'Your private next step' });
        const save = screen.getByRole('button', { name: 'Save next step' });
        expect(textarea).toHaveValue('  Legacy note  ');
        expect(save).toBeDisabled();
        expect(mocked.save).not.toHaveBeenCalled();
        fireEvent.change(textarea, { target: { value: 'Updated' } });
        fireEvent.click(save);
        await waitFor(() => expect(mocked.save).toHaveBeenCalledWith({ savedId: 'saved', expectedRevision: 'r1', note: 'Updated' }));
        expect(await screen.findByRole('status')).toHaveTextContent('Private next step saved.');
        fireEvent.change(textarea, { target: { value: 'Next' } });
        fireEvent.click(save);
        await waitFor(() => expect(mocked.save).toHaveBeenCalledWith({ savedId: 'saved', expectedRevision: 'r2', note: 'Next' }));
    });
    it('retains a losing draft and offers explicit reload rather than falsely reporting save', async () => {
        mocked.save.mockResolvedValue({ ok: false, code: 'CONFLICT', error: 'Note changed. Reload.' });
        render(<ReadinessNoteEditor savedId="saved" note="Old" revision="r1"/>);
        const textarea = screen.getByRole('textbox', { name: 'Your private next step' });
        fireEvent.change(textarea, { target: { value: 'My draft' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save next step' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Note changed. Reload.');
        expect(textarea).toHaveValue('My draft');
        fireEvent.click(screen.getByRole('button', { name: /Reload account notes/ }));
        expect(mocked.refresh).toHaveBeenCalledOnce();
    });
});
