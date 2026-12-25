// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocked = vi.hoisted(() => ({ save: vi.fn(), reload: vi.fn() }));
vi.mock('@/actions/application-readiness.actions', () => ({ saveReadinessNoteAction: mocked.save, reloadReadinessNoteAction: mocked.reload }));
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
        mocked.reload.mockResolvedValue({ ok: false, code: 'CONFLICT', error: 'No current note.' });
        render(<ReadinessNoteEditor savedId="saved" note="Old" revision="r1"/>);
        const textarea = screen.getByRole('textbox', { name: 'Your private next step' });
        fireEvent.change(textarea, { target: { value: 'My draft' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save next step' }));
        expect(await screen.findByRole('alert')).toHaveTextContent('Note changed. Reload.');
        expect(textarea).toHaveValue('My draft');
        fireEvent.click(screen.getByRole('button', { name: /Reload account notes/ }));
        expect(mocked.reload).toHaveBeenCalledExactlyOnceWith('saved');
        expect(await screen.findByRole('alert')).toHaveTextContent('No current note.');
        expect(textarea).toHaveValue('My draft');
        expect(screen.getByRole('button', { name: 'Save next step' })).toBeDisabled();
    });
    it('holds the current draft while save is pending and restores editing after response', async () => {
        let finish!: (value: unknown) => void;
        mocked.save.mockReturnValue(new Promise(resolve => { finish = resolve; }));
        render(<ReadinessNoteEditor savedId="saved" note="Old" revision="r1"/>);
        const textarea = screen.getByRole('textbox', { name: 'Your private next step' });
        fireEvent.change(textarea, { target: { value: 'My draft' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save next step' }));
        expect(textarea).toHaveAttribute('readonly');
        fireEvent.change(textarea, { target: { value: 'Attempted edit while waiting' } });
        expect(textarea).toHaveValue('My draft');
        await act(async () => finish({ ok: true, data: { note: 'My draft', revision: 'r2' } }));
        expect(textarea).not.toHaveAttribute('readonly');
        expect(textarea).toHaveValue('My draft');
    });
    it('compares the latest owner note before explicitly keeping a draft and retries only with fresh revision', async () => {
        mocked.save.mockResolvedValueOnce({ ok: false, code: 'CONFLICT', error: 'Note changed. Reload.' })
            .mockResolvedValueOnce({ ok: true, data: { note: 'My draft', revision: 'r3' } });
        mocked.reload.mockResolvedValue({ ok: true, data: { note: 'Another device', revision: 'r2' } });
        render(<ReadinessNoteEditor savedId="saved" note="Old" revision="r1"/>);
        const textarea = screen.getByRole('textbox', { name: 'Your private next step' });
        fireEvent.change(textarea, { target: { value: 'My draft' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save next step' }));
        fireEvent.click(await screen.findByRole('button', { name: /Reload account notes/ }));
        expect(await screen.findByText('Another device')).toBeInTheDocument();
        expect(screen.getByText('Latest account note', { exact: true })).toHaveFocus();
        expect(textarea).toHaveValue('My draft');
        expect(screen.getByRole('button', { name: 'Save next step' })).toBeDisabled();
        expect(mocked.reload).toHaveBeenCalledExactlyOnceWith('saved');
        fireEvent.click(screen.getByRole('button', { name: 'Keep draft for review' }));
        expect(textarea).toHaveFocus();
        expect(mocked.save).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByRole('button', { name: 'Save next step' }));
        await waitFor(() => expect(mocked.save).toHaveBeenLastCalledWith({ savedId: 'saved', expectedRevision: 'r2', note: 'My draft' }));
    });
    it('drops a draft only after explicit selection of the latest account note', async () => {
        mocked.save.mockResolvedValue({ ok: false, code: 'CONFLICT', error: 'Note changed. Reload.' });
        mocked.reload.mockResolvedValue({ ok: true, data: { note: 'Latest', revision: 'r2' } });
        render(<ReadinessNoteEditor savedId="saved" note="Old" revision="r1"/>);
        const textarea = screen.getByRole('textbox', { name: 'Your private next step' });
        fireEvent.change(textarea, { target: { value: 'My draft' } });
        fireEvent.click(screen.getByRole('button', { name: 'Save next step' }));
        fireEvent.click(await screen.findByRole('button', { name: /Reload account notes/ }));
        fireEvent.click(await screen.findByRole('button', { name: 'Use latest (discard draft)' }));
        expect(textarea).toHaveValue('Latest');
        expect(screen.getByRole('button', { name: 'Save next step' })).toBeDisabled();
        expect(mocked.save).toHaveBeenCalledTimes(1);
    });

});
