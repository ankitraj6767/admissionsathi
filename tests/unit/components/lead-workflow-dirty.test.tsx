// @vitest-environment jsdom
import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {beforeEach,describe,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({update:vi.fn(),refresh:vi.fn()}));
vi.mock('@/actions/admin/lead.actions',()=>({updateLeadWorkflowAction:mocks.update}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:mocks.refresh})}));
import {LeadWorkflowForm} from '@/components/admin/lead-workflow-form';
const lead={id:'fixture',status:'new',priority:'medium',assignedTo:'a',followUpAt:'2026-12-25T18:35:27.125Z',lostReason:'Not reachable'};
const counsellors=[{id:'a',name:'Counsellor A',activeLeadCount:1,isAcceptingLeads:true},{id:'b',name:'Counsellor B',activeLeadCount:1,isAcceptingLeads:true}];
const props={lead,counsellors,canAssign:true};
beforeEach(()=>{vi.resetAllMocks();mocks.update.mockResolvedValue({ok:true,data:{leadId:'fixture',status:'new'}});});
const input=(label:string)=>screen.getByLabelText(label);
const change=(label:string,value:string)=>fireEvent.change(input(label),{target:{value}});
const save=()=>fireEvent.click(screen.getByRole('button',{name:'Save update'}));
describe('lead workflow explicit dirty fields',()=>{
    it('note-only submits no stale stage, priority, assignment, date or reason; pristine fields adopt new props',async()=>{
        const {rerender}=render(<LeadWorkflowForm {...props}/>);
        change('Internal note','Note only');
        save();await waitFor(()=>expect(mocks.update).toHaveBeenCalledExactlyOnceWith({id:'fixture',note:'Note only'}));
        await waitFor(()=>expect(screen.getByRole('button',{name:'Save update'})).not.toBeDisabled());
        rerender(<LeadWorkflowForm {...props} lead={{...lead,status:'qualified',priority:'high',assignedTo:'b',lostReason:'Budget mismatch'}}/>);
        expect(input('Stage')).toHaveValue('qualified');expect(input('Priority')).toHaveValue('high');expect(input('Assigned counsellor')).toHaveValue('b');expect(input('Lost reason')).toHaveValue('Budget mismatch');
        change('Internal note','Second note');save();
        await waitFor(()=>expect(mocks.update).toHaveBeenLastCalledWith({id:'fixture',note:'Second note'}));
    });
    it('preserves dirty fields across another staff snapshot; submits only actual changes, permission revoked removes assignment',async()=>{
        const {rerender}=render(<LeadWorkflowForm {...props}/>);
        change('Stage','contacted');change('Assigned counsellor','b');
        rerender(<LeadWorkflowForm {...props} lead={{...lead,priority:'urgent'}} canAssign={false}/>);
        expect(input('Stage')).toHaveValue('contacted');expect(input('Priority')).toHaveValue('urgent');
        expect(screen.queryByLabelText('Assigned counsellor')).not.toBeInTheDocument();
        save();await waitFor(()=>expect(mocks.update).toHaveBeenCalledExactlyOnceWith({id:'fixture',status:'contacted'}));
    });
    it('preserves explicitly changed authorized assignment and follow-up clear without resending after success',async()=>{
        render(<LeadWorkflowForm {...props}/>);
        change('Assigned counsellor','b');change('Follow-up time (IST)','');
        save();await waitFor(()=>expect(mocks.update).toHaveBeenCalledExactlyOnceWith({id:'fixture',assignedTo:'b',followUpAt:''}));
        await waitFor(()=>expect(screen.getByRole('button',{name:'Save update'})).not.toBeDisabled());
        change('Internal note','Next note');save();
        await waitFor(()=>expect(mocks.update).toHaveBeenLastCalledWith({id:'fixture',note:'Next note'}));
    });
    it('guards duplicate submits and preserves newer note/call draft entered while previous request pending',async()=>{
        let resolve!:(value:unknown)=>void;
        mocks.update.mockReturnValueOnce(new Promise(result=>{resolve=result;}));
        const {container}=render(<LeadWorkflowForm {...props}/>);
        change('Internal note','First');change('Call outcome','connected');
        fireEvent.submit(container.querySelector('form')!);fireEvent.submit(container.querySelector('form')!);
        expect(mocks.update).toHaveBeenCalledExactlyOnceWith({id:'fixture',note:'First',callOutcome:'connected'});
        change('Internal note','Newer draft');change('Call outcome','busy');
        await act(async()=>resolve({ok:true,data:{leadId:'fixture',status:'new'}}));
        expect(input('Internal note')).toHaveValue('Newer draft');expect(input('Call outcome')).toHaveValue('busy');
        save();await waitFor(()=>expect(mocks.update).toHaveBeenLastCalledWith({id:'fixture',note:'Newer draft',callOutcome:'busy'}));
    });
    it('ambiguous response preserves draft and blocks duplicate timeline action; definite failure retryable',async()=>{
        mocks.update.mockResolvedValueOnce({ok:false,code:'CONFLICT',error:'Protected'});
        mocks.update.mockRejectedValueOnce(new Error('Private transport failure'));
        const {container}=render(<LeadWorkflowForm {...props}/>);
        change('Internal note','Draft');save();
        await waitFor(()=>expect(screen.getByText('Protected')).toBeInTheDocument());
        await waitFor(()=>expect(screen.getByRole('button',{name:'Save update'})).not.toBeDisabled());
        save();await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('may already be recorded'));
        expect(input('Internal note')).toHaveValue('Draft');
        expect(screen.getByRole('button',{name:'Save update'})).toBeDisabled();
        fireEvent.submit(container.querySelector('form')!);
        expect(mocks.update).toHaveBeenCalledTimes(2);expect(mocks.refresh).not.toHaveBeenCalled();
    });
    it('does not restore a pending assignment draft after permission is revoked and later refreshed',async()=>{
        let resolve!:(value:unknown)=>void;
        mocks.update.mockReturnValueOnce(new Promise(result=>{resolve=result;}));
        const unassignedLead={...lead,assignedTo:undefined};
        const {rerender}=render(<LeadWorkflowForm {...props} lead={unassignedLead}/>);
        change('Assigned counsellor','b');save();
        rerender(<LeadWorkflowForm {...props} lead={unassignedLead} canAssign={false}/>);
        await act(async()=>resolve({ok:true,data:{leadId:'fixture',status:'new'}}));
        rerender(<LeadWorkflowForm {...props} lead={{...lead,assignedTo:'b'}} canAssign/>);
        expect(input('Assigned counsellor')).toHaveValue('b');
        change('Internal note','New note');save();
        await waitFor(()=>expect(mocks.update).toHaveBeenLastCalledWith({id:'fixture',note:'New note'}));
    });
});
