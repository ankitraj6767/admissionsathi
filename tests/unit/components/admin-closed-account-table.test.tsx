// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataTable } from '@/components/admin/data-table';
const mock=vi.hoisted(()=>({bulk:vi.fn().mockResolvedValue({ok:true}),remove:vi.fn(),refresh:vi.fn()}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:mock.refresh}),useSearchParams:()=>new URLSearchParams()}));
vi.mock('@/actions/admin/crud.actions',()=>({bulkStatusAction:mock.bulk,deleteResourceAction:mock.remove}));
describe('closed user admin list controls',()=>{
    it('marks the closed row read-only and excludes it from all-row status changes',async()=>{
        render(<DataTable resourceKey="users" titleField="name" columns={[{name:'name',label:'User'}]} rows={[{_id:'a',name:'Closed',closedAccount:true},{_id:'b',name:'Ordinary'}]} page={1} totalPages={1} total={2} pageSize={20} statusOptions={['active','suspended']} bulkStatusOptions={['active','suspended']} canUpdate canDelete filters={{}} />);
        expect(screen.getByRole('link',{name:'View Closed'})).toBeInTheDocument();
        expect(screen.queryByRole('button',{name:'Delete Closed'})).not.toBeInTheDocument();
        expect(screen.getByRole('checkbox',{name:'Select Closed'})).toBeDisabled();
        expect(screen.getByRole('link',{name:'Edit Ordinary'})).toBeInTheDocument();
        const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);
        fireEvent.click(screen.getByRole('checkbox',{name:'Select all records on this page'}));
        fireEvent.change(screen.getByRole('combobox',{name:'Bulk set status'}),{target:{value:'active'}});
        fireEvent.click(screen.getByRole('button',{name:'Apply to selected'}));
        await waitFor(()=>expect(mock.bulk).toHaveBeenCalledWith('users',{ids:['b'],status:'active'}));
        confirm.mockRestore();
    });
});
