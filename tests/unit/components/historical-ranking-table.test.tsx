// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DataTable } from '@/components/admin/data-table';
const mock=vi.hoisted(()=>({bulk:vi.fn().mockResolvedValue({ok:true}),remove:vi.fn(),refresh:vi.fn()}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:mock.refresh}),useSearchParams:()=>new URLSearchParams()}));
vi.mock('@/actions/admin/crud.actions',()=>({bulkStatusAction:mock.bulk,deleteResourceAction:mock.remove}));
describe('historical ranking row affordances',()=>{
    it('allows evidence edit but excludes pinned row from generic deletion and bulk disabling',async()=>{
        render(<DataTable resourceKey="rankings" titleField="collegeName" columns={[{name:'collegeName',label:'College'}]} rows={[{_id:'a',collegeName:'Pinned',historicalRankingLocked:true},{_id:'b',collegeName:'Manual'}]} page={1} totalPages={1} total={2} pageSize={20} statusOptions={['active','inactive']} bulkStatusOptions={['active','inactive']} canUpdate canDelete filters={{}} />);
        expect(screen.getByRole('link',{name:'Edit Pinned'})).toBeInTheDocument();
        expect(screen.queryByRole('button',{name:'Delete Pinned'})).not.toBeInTheDocument();
        expect(screen.getByRole('checkbox',{name:'Select Pinned'})).toBeDisabled();
        expect(screen.getByText('Source-pinned')).toBeInTheDocument();
        const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);
        fireEvent.click(screen.getByRole('checkbox',{name:'Select all records on this page'}));
        fireEvent.change(screen.getByRole('combobox',{name:'Bulk set status'}),{target:{value:'inactive'}});
        fireEvent.click(screen.getByRole('button',{name:'Apply to selected'}));
        await waitFor(()=>expect(mock.bulk).toHaveBeenCalledWith('rankings',{ids:['b'],status:'inactive'}));
        confirm.mockRestore();
    });
});
