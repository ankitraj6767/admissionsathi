// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
    it.each(['FORBIDDEN', 'UNAUTHENTICATED'])('honors %s from an in-flight search even after Reset, retaining only opaque current ID', async (code) => {
        let resolve!: (result: unknown) => void;
        search.mockReturnValueOnce(new Promise(result => { resolve = result; }));
        render(<Fixture initial={a} />);
        const select = screen.getByRole('combobox', { name: 'College' });
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Check access' } });
        fireEvent.click(screen.getByRole('button', { name: 'Find College' }));
        fireEvent.click(screen.getByRole('button', { name: 'Reset choices' }));
        expect(screen.getByRole('option', { name: 'First listed college' })).toBeInTheDocument();
        await act(async () => resolve({ ok: false, code, error: 'Denied' }));
        expect(select).toBeDisabled();
        expect(select).toHaveValue(a);
        expect(screen.queryByRole('option', { name: 'First listed college' })).not.toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('Target read permission is no longer available');
    });

    it('ignores any later success after a reset request returns permission denial', async () => {
        let old!: (result: unknown) => void;
        let later!: (result: unknown) => void;
        search.mockReturnValueOnce(new Promise(result => { old = result; }));
        search.mockReturnValueOnce(new Promise(result => { later = result; }));
        render(<Fixture />);
        const begin = (term: string) => {
            fireEvent.change(screen.getByRole('searchbox'), { target: { value: term } });
            fireEvent.click(screen.getByRole('button', { name: 'Find College' }));
        };
        begin('Old search');
        fireEvent.click(screen.getByRole('button', { name: 'Reset choices' }));
        begin('New search');
        await act(async () => old({ ok: false, code: 'FORBIDDEN', error: 'Denied' }));
        await act(async () => later({ ok: true, data: { options: [{ label: 'Late success', value: beyond }] } }));
        expect(screen.getByRole('combobox', { name: 'College' })).toBeDisabled();
        expect(screen.queryByRole('option', { name: 'Late success' })).not.toBeInTheDocument();
    });

    it('does not apply an unmounted reference identity denial to a different target model', async () => {
        let resolve!: (result: unknown) => void;
        search.mockReturnValueOnce(new Promise(result => { resolve = result; }));
        const props = { id:'target', name:'target', label:'Target', labelField:'name', value:'', onChange:vi.fn() };
        const { rerender } = render(<AdminReferencePicker {...props} refModel="College" initialOptions={[{ label:'College label', value:a }]} />);
        fireEvent.change(screen.getByRole('searchbox'), { target: { value:'College' } });
        fireEvent.click(screen.getByRole('button', { name:'Find Target' }));
        rerender(<AdminReferencePicker {...props} refModel="Course" initialOptions={[{ label:'Course label', value:beyond }]} />);
        await act(async () => resolve({ ok:false,code:'FORBIDDEN',error:'Denied' }));
        expect(screen.getByRole('combobox')).not.toBeDisabled();
        expect(screen.getByRole('option',{name:'Course label'})).toBeInTheDocument();
        expect(screen.queryByRole('option',{name:'College label'})).not.toBeInTheDocument();
    });
    it('still ignores harmless results for a reset search without disabling selection', async () => {
        let resolve!: (result: unknown) => void;
        search.mockReturnValueOnce(new Promise(result => { resolve = result; }));
        render(<Fixture />);
        fireEvent.change(screen.getByRole('searchbox'), { target: { value:'Discarded query' } });
        fireEvent.click(screen.getByRole('button', { name:'Find College' }));
        fireEvent.click(screen.getByRole('button', { name:'Reset choices' }));
        await act(async () => resolve({ ok:true,data:{options:[{label:'Discarded result',value:beyond}]} }));
        expect(screen.getByRole('combobox')).not.toBeDisabled();
        expect(screen.getByRole('option',{name:'First listed college'})).toBeInTheDocument();
        expect(screen.queryByRole('option',{name:'Discarded result'})).not.toBeInTheDocument();
    });
});
