// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const { search } = vi.hoisted(() => ({ search: vi.fn() }));
vi.mock('@/actions/admin/crud.actions', () => ({ searchReferenceAction: search }));
import { AdminReferencePicker } from '@/components/admin/admin-reference-picker';

const a = '507f1f77bcf86cd799439011', beyond = '507f1f77bcf86cd799439012';
function Fixture({ initial = '' }: { initial?: string }) {
    const [value, setValue] = useState(initial);
    return <form onSubmit={(event) => { throw new Error('Search submitted outer form: ' + event.type); }}>
        <label htmlFor="college">College</label>
        <AdminReferencePicker id="college" name="college" label="College" refModel="College" labelField="name"
            initialOptions={[{ label: 'First listed college', value: a }]} value={value} onChange={setValue} />
    </form>;
}
beforeEach(() => search.mockReset());

describe('scalable admin reference picker', () => {
    it('searches beyond initial bounded choices only by explicit intent, never submits form or auto-selects', async () => {
        render(<Fixture />);
        expect(search).not.toHaveBeenCalled();
        const query = screen.getByRole('searchbox', { name: 'Search College' });
        fireEvent.change(query, { target: { value: 'Later college' } });
        expect(search).not.toHaveBeenCalled();
        search.mockResolvedValueOnce({ ok: true, data: { options: [{ label: 'Later college', value: beyond }] } });
        fireEvent.keyDown(query, { key: 'Enter' });
        await waitFor(() => expect(screen.getByRole('option', { name: 'Later college' })).toBeInTheDocument());
        expect(search).toHaveBeenCalledExactlyOnceWith('College', 'name', 'Later college');
        const select = screen.getByRole('combobox', { name: 'College' });
        expect(select).toHaveValue('');
        fireEvent.change(select, { target: { value: beyond } });
        fireEvent.click(screen.getByRole('button', { name: 'Reset choices' }));
        expect(select).toHaveValue(beyond);
        expect(screen.getByRole('option', { name: 'Later college' })).toBeInTheDocument();
        expect(search).toHaveBeenCalledTimes(1);
    });

    it('retains an existing non-listed selection across empty search results without public label lookup', async () => {
        render(<Fixture initial={beyond} />);
        const select = screen.getByRole('combobox', { name: 'College' });
        expect(select).toHaveValue(beyond);
        expect(screen.getByRole('option', { name: 'Current linked record (not listed)' })).toBeInTheDocument();
        search.mockResolvedValueOnce({ ok: true, data: { options: [] } });
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Missing' } });
        fireEvent.click(screen.getByRole('button', { name: 'Find College' }));
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('No records match'));
        expect(select).toHaveValue(beyond);
    });

    it('clears labels and disables relationship selection when current server permissions deny access', async () => {
        render(<Fixture initial={a} />);
        search.mockResolvedValueOnce({ ok: false, code: 'FORBIDDEN', error: 'Denied' });
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Missing' } });
        fireEvent.click(screen.getByRole('button', { name: 'Find College' }));
        await waitFor(() => expect(screen.getByRole('combobox', { name: 'College' })).toBeDisabled());
        expect(screen.queryByRole('option', { name: 'First listed college' })).not.toBeInTheDocument();
        expect(screen.getByRole('combobox', { name: 'College' })).toHaveValue(a);
    });
});
