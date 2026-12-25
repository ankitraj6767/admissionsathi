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
beforeEach(() => { mock.bulk.mockResolvedValue({ ok: true, message: 'Updated.' }); });

describe('admin table operational controls', () => {
    it('sorts the entire server result rather than toggling the current rows locally', () => {
        render(<DataTable {...base} />);
        fireEvent.click(screen.getByRole('button', { name: 'Sort by College ascending' }));
        expect(mock.push).toHaveBeenCalledWith('/admin/rankings?sort=collegeName&order=asc');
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
});
