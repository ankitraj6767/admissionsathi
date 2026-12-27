// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataTable } from '@/components/admin/data-table';

const mock = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), bulk: vi.fn(), remove: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mock.push, refresh: mock.refresh }), useSearchParams: () => new URLSearchParams() }));
vi.mock('@/actions/admin/crud.actions', () => ({ bulkStatusAction: mock.bulk, deleteResourceAction: mock.remove }));
const base = {
    resourceKey: 'rankings', titleField: 'collegeName', columns: [{ name: 'collegeName', label: 'College' }],
    rows: [{ _id: 'a', collegeName: 'College A' }, { _id: 'b', collegeName: 'College B' }],
    page: 1, totalPages: 2, total: 4, pageSize: 2, statusOptions: ['active', 'inactive'], bulkStatusOptions: ['active', 'inactive'],
    canUpdate: true, canDelete: false, filters: {},
};
beforeEach(() => { vi.clearAllMocks(); mock.bulk.mockResolvedValue({ ok: true, message: 'Updated.' }); });

describe('admin table operational controls', () => {
    it('sorts the entire server result rather than toggling the current rows locally', () => {
        render(<DataTable {...base} />);
        fireEvent.click(screen.getByRole('button', { name: 'Sort by College ascending' }));
        expect(mock.push).toHaveBeenCalledWith('/admin/rankings?sort=collegeName&order=asc');
    });
    it('names the focusable scroll region and selects through the larger native label without selecting source-pinned rows', () => {
        render(<DataTable {...base} rows={[...base.rows, { _id: 'p', collegeName: 'Pinned', historicalRankingLocked: true }]} />);
        expect(screen.getByRole('region', { name: 'Records table, scroll horizontally for more columns' })).toHaveAttribute('tabindex', '0');
        const all = screen.getByRole('checkbox', { name: 'Select all records on this page' }) as HTMLInputElement;
        const record = screen.getByRole('checkbox', { name: 'Select College A' }) as HTMLInputElement;
        const pinned = screen.getByRole('checkbox', { name: 'Select Pinned' }) as HTMLInputElement;
        expect(record.parentElement?.tagName).toBe('LABEL');
        expect(all.parentElement?.tagName).toBe('LABEL');
        fireEvent.click(record.parentElement!);
        expect(record).toBeChecked();
        expect(all.indeterminate).toBe(true);
        fireEvent.click(all.parentElement!);
        expect(all).toBeChecked();
        expect(pinned).toBeDisabled();
        expect(pinned).not.toBeChecked();
    });
    it('keeps row actions in their own navigable column, with source-pinned deletion withheld', () => {
        render(<DataTable {...base} canDelete rows={[...base.rows, { _id: 'p', collegeName: 'Pinned', historicalRankingLocked: true }]} />);
        const edit = screen.getByRole('link', { name: 'Edit College A' });
        const remove = screen.getByRole('button', { name: 'Delete College A' });
        expect(screen.getByRole('columnheader', { name: 'Actions' })).toHaveClass('lg:sticky');
        expect(edit.closest('td')).toHaveClass('lg:sticky');
        expect(edit.closest('td')).not.toHaveClass('sticky');
        expect(edit).toHaveClass('min-w-11', 'h-11', 'lg:h-9');
        expect(remove).toHaveClass('w-11', 'h-11', 'lg:h-9');
        expect(edit).toHaveAttribute('href', '/admin/rankings/a');
        expect(screen.getByRole('link', { name: 'Edit Pinned' })).toHaveAttribute('href', '/admin/rankings/p');
        expect(screen.queryByRole('button', { name: 'Delete Pinned' })).not.toBeInTheDocument();
        expect(mock.remove).not.toHaveBeenCalled();
    });
    it('only bulk applies explicit confirmed selected visible rows', async () => {
        const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
        render(<DataTable {...base} />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select all records on this page' }));
        fireEvent.change(screen.getByRole('combobox', { name: 'Bulk set status' }), { target: { value: 'inactive' } });
        expect(mock.bulk).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Apply to selected' }));
        await waitFor(() => expect(mock.bulk).toHaveBeenCalledWith('rankings', { ids: ['a', 'b'], status: 'inactive' }));
        expect(confirm).toHaveBeenCalledOnce();
        confirm.mockRestore();
    });
    it('does not retain unseen records after result changes or show bulk controls to read-only staff', () => {
        const { rerender } = render(<DataTable {...base} />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select College A' }));
        rerender(<DataTable {...base} rows={[{ _id: 'c', collegeName: 'College C' }]} page={2} />);
        expect(screen.queryByRole('button', { name: 'Apply to selected' })).not.toBeInTheDocument();
        rerender(<DataTable {...base} canUpdate={false} />);
        expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'View College A' })).toHaveAttribute('href', '/admin/rankings/a');
    });
    it('clears committed page/filter selection including browser return and same visible IDs without remounting focus', () => {
        const { rerender } = render(<DataTable {...base} />);
        const search = screen.getByRole('textbox', { name: 'Search records' });
        search.focus();
        const select = () => screen.getByRole('checkbox', { name: 'Select College A' });
        fireEvent.click(select());
        fireEvent.change(screen.getByRole('combobox', { name: 'Bulk set status' }), { target: { value: 'inactive' } });
        rerender(<DataTable {...base} page={2} rows={[{ _id: 'c', collegeName: 'College C' }]} />);
        rerender(<DataTable {...base} />);
        expect(select()).not.toBeChecked();
        expect(screen.queryByRole('button', { name: 'Apply to selected' })).not.toBeInTheDocument();
        fireEvent.click(select());
        rerender(<DataTable {...base} filters={{ status: 'active' }} />);
        expect(select()).not.toBeChecked();
        expect(screen.getByRole('textbox', { name: 'Search records' })).toBe(search);
        expect(mock.bulk).not.toHaveBeenCalled();
    });
    it('announces both first selection and clear via one persistent live region and never revives a revoked row', () => {
        const { rerender, container } = render(<DataTable {...base} />);
        const live = container.querySelector('[aria-live="polite"][aria-atomic="true"]');
        expect(live).toHaveTextContent('No records selected');
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select College A' }));
        expect(live).toHaveTextContent('1 selected on this page');
        rerender(<DataTable {...base} rows={[{ ...base.rows[0], historicalRankingLocked: true }, base.rows[1]]} />);
        expect(live).toHaveTextContent('No records selected');
        rerender(<DataTable {...base} />);
        expect(screen.getByRole('checkbox', { name: 'Select College A' })).not.toBeChecked();
        expect(container.querySelector('[aria-live="polite"][aria-atomic="true"]')).toBe(live);
    });
    it('blocks blind retry when bulk outcome is uncertain, keeps alert across result context changes', async () => {
        const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
        mock.bulk.mockRejectedValueOnce(new Error('Connection interrupted'));
        const { rerender } = render(<DataTable {...base} canDelete />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'Select College A' }));
        fireEvent.change(screen.getByRole('combobox', { name: 'Bulk set status' }), { target: { value: 'inactive' } });
        fireEvent.click(screen.getByRole('button', { name: 'Apply to selected' }));
        await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('may already have been saved'));
        expect(screen.getByRole('button', { name: 'Reload current records' })).toBeInTheDocument();
        expect(screen.getByRole('checkbox', { name: 'Select College A' })).not.toBeChecked();
        expect(screen.getByRole('checkbox', { name: 'Select College A' })).toBeDisabled();
        expect(screen.queryByRole('button', { name: 'Apply to selected' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Delete College A' })).toBeDisabled();
        expect(mock.refresh).not.toHaveBeenCalled();
        rerender(<DataTable {...base} canDelete filters={{ status: 'active' }} />);
        expect(screen.getByRole('alert')).toHaveTextContent('could not be confirmed');
        expect(screen.getByRole('button', { name: 'Delete College B' })).toBeDisabled();
        fireEvent.click(screen.getByRole('button', { name: 'Delete College B' }));
        expect(mock.remove).not.toHaveBeenCalled();
        expect(mock.bulk).toHaveBeenCalledOnce();
        confirm.mockRestore();
    });
    it('guards rapid delete clicks and keeps explicitly reported server rejection retryable', async () => {
        const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
        let resolve!: (value: { ok: false; error: string }) => void;
        mock.remove.mockReturnValueOnce(new Promise(result => { resolve = result; }));
        render(<DataTable {...base} canDelete />);
        const button = screen.getByRole('button', { name: 'Delete College A' });
        fireEvent.click(button);
        fireEvent.click(button);
        expect(mock.remove).toHaveBeenCalledOnce();
        resolve({ ok: false, error: 'Record was protected' });
        await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Record was protected'));
        await waitFor(() => expect(button).not.toBeDisabled());
        expect(screen.queryByRole('button', { name: 'Reload current records' })).not.toBeInTheDocument();
        expect(mock.refresh).toHaveBeenCalledOnce();
        confirm.mockRestore();
    });
    it('handles a rejected delete without leaking transport details or sending a second request', async () => {
        const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
        mock.remove.mockRejectedValueOnce(new Error('Private transport detail'));
        render(<DataTable {...base} canDelete />);
        const button = screen.getByRole('button', { name: 'Delete College A' });
        fireEvent.click(button);
        await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('could not be confirmed'));
        expect(screen.getByRole('alert')).not.toHaveTextContent('Private transport detail');
        expect(button).toBeDisabled();
        fireEvent.click(button);
        expect(mock.remove).toHaveBeenCalledOnce();
        confirm.mockRestore();
    });
    it('never resurrects unsubmitted search text when browser history returns to an older query', () => {
        const { rerender } = render(<DataTable {...base} filters={{ q: 'alpha' }} />);
        const input = screen.getByRole('textbox', { name: 'Search records' });
        rerender(<DataTable {...base} filters={{ q: 'beta' }} />);
        fireEvent.change(input, { target: { value: 'unsubmitted beta draft' } });
        expect(input).toHaveValue('unsubmitted beta draft');
        rerender(<DataTable {...base} filters={{ q: 'alpha' }} />);
        expect(input).toHaveValue('alpha');
        rerender(<DataTable {...base} filters={{ q: 'beta' }} />);
        expect(input).toHaveValue('beta');
        expect(screen.getByRole('textbox', { name: 'Search records' })).toBe(input);
    });
    it('retains in-progress text on same-query refresh but resets when a different filter/page/sort commits', () => {
        const { rerender } = render(<DataTable {...base} filters={{ q: 'alpha' }} />);
        const input = screen.getByRole('textbox', { name: 'Search records' });
        input.focus();
        fireEvent.change(input, { target: { value: 'draft' } });
        rerender(<DataTable {...base} rows={[{ _id: 'c', collegeName: 'College C' }]} filters={{ q: 'alpha' }} />);
        expect(input).toHaveValue('draft');
        expect(input).toHaveFocus();
        rerender(<DataTable {...base} filters={{ q: 'alpha', status: 'active' }} />);
        expect(input).toHaveValue('alpha');
        fireEvent.change(input, { target: { value: 'second draft' } });
        rerender(<DataTable {...base} filters={{ q: 'alpha', status: 'active' }} page={2} />);
        expect(input).toHaveValue('alpha');
        fireEvent.change(input, { target: { value: 'third draft' } });
        rerender(<DataTable {...base} filters={{ q: 'alpha', status: 'active', sort: 'collegeName', order: 'asc' }} page={2} />);
        expect(input).toHaveValue('alpha');
        expect(input).toHaveFocus();
    });
});
