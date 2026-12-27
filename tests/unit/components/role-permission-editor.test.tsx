// @vitest-environment jsdom
import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {beforeEach,describe,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({save:vi.fn(),refresh:vi.fn()}));
vi.mock('@/actions/admin/role.actions',()=>({updateRolePermissionsAction:mocks.save}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:mocks.refresh})}));
import {RolePermissionEditor} from '@/components/admin/role-permission-editor';
const roles=[
    {id:'super',key:'super_admin',name:'Super Admin',permissions:['college.read','college.update'],isSystem:true,revision:'rev-super'},
    {id:'editor',key:'editor',name:'Editor',permissions:['college.read'],isSystem:false,revision:'rev-editor'},
];
const groups=[{label:'College',permissions:['college.read','college.update']}];
beforeEach(()=>{vi.resetAllMocks();mocks.save.mockResolvedValue({ok:true,data:{revision:'next'}});});
describe('role permission matrix guarded controls',()=>{
    it('explicitly disables immutable first-legend group control and never changes displayed permissions',()=>{
        render(<RolePermissionEditor roles={roles} groups={groups}/>);
        const group=screen.getByRole('button',{name:'Clear College permissions'});
        expect(group).toBeDisabled();
        fireEvent.click(group);
        expect(screen.getByText('2 permissions')).toBeInTheDocument();
        expect(screen.getAllByRole('checkbox').every(box=>(box as HTMLInputElement).checked)).toBe(true);
        expect(mocks.save).not.toHaveBeenCalled();
    });
    it('prevents group changes and duplicate save during a pending write, retains exact reviewed revision',async()=>{
        let resolve!:(result:unknown)=>void;
        mocks.save.mockReturnValueOnce(new Promise(result=>{resolve=result;}));
        render(<RolePermissionEditor roles={roles} groups={groups}/>);
        fireEvent.change(screen.getByRole('combobox',{name:'Select role'}),{target:{value:'editor'}});
        fireEvent.click(screen.getByRole('button',{name:'Select all College permissions'}));
        const save=screen.getByRole('button',{name:'Save permissions'});
        fireEvent.click(save);fireEvent.click(save);
        expect(mocks.save).toHaveBeenCalledExactlyOnceWith({roleKey:'editor',permissions:['college.read','college.update'],expectedRevision:'rev-editor'});
        const clear=screen.getByRole('button',{name:'Clear College permissions'});
        expect(clear).toBeDisabled();fireEvent.click(clear);
        expect(screen.getByText('2 permissions')).toBeInTheDocument();
        resolve({ok:true,data:{revision:'new-revision'},message:'Saved'});
        await waitFor(()=>expect(screen.getByRole('status')).toHaveTextContent('Saved'));
        await waitFor(()=>expect(screen.getByRole('button',{name:'Save permissions'})).not.toBeDisabled());
        fireEvent.click(screen.getByRole('button',{name:'Clear College permissions'}));
        fireEvent.click(screen.getByRole('button',{name:'Save permissions'}));
        await waitFor(()=>expect(mocks.save).toHaveBeenLastCalledWith({roleKey:'editor',permissions:[],expectedRevision:'new-revision'}));
    });
    it('stale permissions are visibly immutable while a definite non-stale error remains retryable',async()=>{
        mocks.save.mockResolvedValueOnce({ok:false,code:'STALE',error:'Revision changed'});
        render(<RolePermissionEditor roles={roles} groups={groups}/>);
        fireEvent.change(screen.getByRole('combobox',{name:'Select role'}),{target:{value:'editor'}});
        fireEvent.click(screen.getByRole('button',{name:'Save permissions'}));
        await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('Revision changed'));
        expect(screen.getByRole('button',{name:'Select all College permissions'})).toBeDisabled();
        expect(screen.getByRole('button',{name:'Save permissions'})).toBeDisabled();
        fireEvent.change(screen.getByRole('combobox',{name:'Select role'}),{target:{value:'super_admin'}});
        fireEvent.change(screen.getByRole('combobox',{name:'Select role'}),{target:{value:'editor'}});
        mocks.save.mockResolvedValueOnce({ok:false,code:'CONFLICT',error:'Protected'});
        fireEvent.click(screen.getByRole('button',{name:'Save permissions'}));
        await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('Protected'));
        expect(screen.getByRole('button',{name:'Save permissions'})).not.toBeDisabled();
    });
    it('fails closed on ambiguous role save, retaining reviewed selections without exposing transport details',async()=>{
        mocks.save.mockRejectedValueOnce(new Error('Private transport failure'));
        render(<RolePermissionEditor roles={roles} groups={groups}/>);
        fireEvent.change(screen.getByRole('combobox',{name:'Select role'}),{target:{value:'editor'}});
        fireEvent.click(screen.getByRole('button',{name:'Select all College permissions'}));
        fireEvent.click(screen.getByRole('button',{name:'Save permissions'}));
        await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('may already have been saved'));
        expect(screen.getByRole('alert')).not.toHaveTextContent('Private transport failure');
        expect(screen.getByText('2 permissions')).toBeInTheDocument();
        expect(screen.getByRole('button',{name:'Save permissions'})).toBeDisabled();
        expect(screen.getByRole('button',{name:'Clear College permissions'})).toBeDisabled();
        expect(screen.getByRole('combobox',{name:'Select role'})).toBeDisabled();
        expect(mocks.save).toHaveBeenCalledOnce();expect(mocks.refresh).not.toHaveBeenCalled();
    });
});
