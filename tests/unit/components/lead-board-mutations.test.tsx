// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ update:vi.fn(), refresh:vi.fn() }));
vi.mock('@/actions/admin/lead.actions', () => ({ updateLeadWorkflowAction:mock.update }));
vi.mock('next/navigation', () => ({ useRouter: () => ({refresh:mock.refresh}) }));
import { LeadBoard, type BoardLead, type BoardColumn } from '@/components/admin/lead-board';
const first: BoardLead = {_id:'first',reference:'SYN-1',name:'Synthetic one',phone:'0000000000',source:'admin_manual',status:'new',priority:'medium',createdAt:'2026-12-26'};
const second = {...first,_id:'second',reference:'SYN-2',name:'Synthetic two'};
const columns = (items:BoardLead[]=[first,second]):BoardColumn[] => [{status:'new',total:items.length,items},{status:'qualified',total:0,items:[]},{status:'closed',total:0,items:[]}];
const fixture={counsellors:[{id:'c1',name:'Synthetic counsellor',activeLeadCount:0,isAcceptingLeads:true}],canUpdate:true,canAssign:true};
const card = (name:string) => screen.getByRole('link',{name:new RegExp(name)}).closest('article')!;
const target = () => screen.getByRole('region',{name:'Closed'});
describe('CRM board mutation safety',()=>{
    beforeEach(()=>vi.resetAllMocks());
    it('blocks drag and duplicate submission while another stage change is pending',async()=>{
        let resolve!: (value:unknown)=>void;
        mock.update.mockImplementation(()=>new Promise(done=>{resolve=done;}));
        const user=userEvent.setup();
        render(<LeadBoard columns={columns()} {...fixture}/>);
        await user.selectOptions(screen.getByRole('combobox',{name:'Stage for Synthetic one'}),'qualified');
        expect(mock.update).toHaveBeenCalledWith({id:'first',status:'qualified'});
        expect(card('Synthetic two')).toHaveAttribute('draggable','false');
        fireEvent.dragStart(card('Synthetic two'));
        fireEvent.dragOver(target());
        fireEvent.drop(target());
        expect(mock.update).toHaveBeenCalledTimes(1);
        await act(async()=>resolve({ok:true,data:{leadId:'first',status:'qualified'}}));
        expect(card('Synthetic two')).toHaveAttribute('draggable','true');
    });
    it.each(['removed','withdrawn','moved','permission'])('rejects drag when its current record is %s', async kind=>{
        const {rerender}=render(<LeadBoard columns={columns()} {...fixture}/>);
        fireEvent.dragStart(card('Synthetic one'));
        const next = kind==='removed' ? [second] : kind==='withdrawn' ? [{...first,ownerWithdrawnAt:'2026-12-26'},second] : kind==='moved' ? [{...first,status:'qualified'},second] : [first,second];
        rerender(<LeadBoard columns={columns(next)} {...fixture} canUpdate={kind!=='permission'}/>);
        fireEvent.drop(target());
        expect(mock.update).not.toHaveBeenCalled();
    });
    it('preserves exact authorized assignment, resets select to confirmed placeholder and allows typed retry',async()=>{
        mock.update.mockResolvedValue({ok:false,code:'CONFLICT',error:'Counsellor unavailable'});
        const user=userEvent.setup();
        render(<LeadBoard columns={columns()} {...fixture}/>);
        const assign=screen.getByRole('combobox',{name:'Counsellor for Synthetic one'});
        await user.selectOptions(assign,'c1');
        expect(mock.update).toHaveBeenCalledWith({id:'first',assignedTo:'c1'});
        expect(assign).toHaveValue('');
        expect(await screen.findByText('Counsellor unavailable')).toBeVisible();
        await user.selectOptions(assign,'c1');
        expect(mock.update).toHaveBeenCalledTimes(2);
    });
    it.each(['transport','internal'])('locks workflow after ambiguous %s failure',async kind=>{
        if(kind==='transport')mock.update.mockRejectedValue(new Error('lost response'));
        else mock.update.mockResolvedValue({ok:false,code:'INTERNAL',error:'Unknown failure'});
        const user=userEvent.setup();
        render(<LeadBoard columns={columns()} {...fixture}/>);
        await user.selectOptions(screen.getByRole('combobox',{name:'Stage for Synthetic one'}),'qualified');
        expect(await screen.findByRole('alert')).toHaveTextContent('may already have been saved');
        expect(screen.getByRole('combobox',{name:'Counsellor for Synthetic two'})).toBeDisabled();
        expect(card('Synthetic two')).toHaveAttribute('draggable','false');
        fireEvent.dragStart(card('Synthetic two'));fireEvent.drop(target());
        expect(mock.update).toHaveBeenCalledTimes(1);
    });
});
