// @vitest-environment jsdom
import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock=vi.hoisted(()=>({update:vi.fn(),refresh:vi.fn()}));
vi.mock('@/actions/admin/crud.actions',()=>({createResourceAction:vi.fn(),updateResourceAction:mock.update,deleteResourceAction:vi.fn()}));
vi.mock('@/actions/admin/publication-preflight.actions',()=>({previewPublicationAction:vi.fn()}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:mock.refresh})}));
import { ResourceForm, type ResourceFormProps } from '@/components/admin/resource-form';
const resource:ResourceFormProps['resource']={key:'counselling',label:'Bookings',labelSingular:'Booking',titleField:'reference',fields:[
    {name:'status',label:'Status',type:'select',options:['confirmed','cancelled'],required:true},
    {name:'scheduledAt',label:'Scheduled at (IST)',type:'datetime',timeZone:'Asia/Kolkata'},
    {name:'internalNotes',label:'Internal notes',type:'textarea'},
]};
const old={status:'confirmed',scheduledAt:'2027-01-03T05:00:00.000Z',internalNotes:'Original note'};
const refreshed={...old,status:'cancelled',scheduledAt:'2027-01-04T05:00:00.000Z'};
const props:ResourceFormProps={resource,mode:'edit',docId:'fixture',initialValues:old,referenceOptions:{},canDelete:false};
describe('booking refreshed-context review',()=>{
    beforeEach(()=>{vi.resetAllMocks();mock.update.mockResolvedValue({ok:true,data:{id:'fixture'}});});
    it('retains stale draft, blocks exact form payload after refreshed booking status and slot',async()=>{
        const {rerender,container}=render(<ResourceForm {...props}/>);
        const notes=screen.getByRole('textbox',{name:'Internal notes'});
        fireEvent.change(notes,{target:{value:'Local draft'}});
        rerender(<ResourceForm {...props} initialValues={refreshed}/>);
        expect(screen.getByRole('combobox',{name:/status/i})).toHaveValue('confirmed');
        expect(notes).toHaveValue('Local draft');
        expect(screen.getByRole('alert')).toHaveTextContent('current booking record has changed');
        expect(screen.getByRole('button',{name:'Save changes'})).toBeDisabled();
        await act(async()=>fireEvent.submit(container.querySelector('form')!));
        expect(mock.update).not.toHaveBeenCalled();
        const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
        fireEvent.click(screen.getByRole('button',{name:'Reload current booking'}));
        expect(notes).toHaveValue('Local draft');
        expect(screen.getByRole('button',{name:'Save changes'})).toBeDisabled();
        confirm.mockRestore();
    });
    it('accepts identical refreshed values after a successful save and preserves subsequent exact payload',async()=>{
        const {rerender}=render(<ResourceForm {...props}/>);
        const notes=screen.getByRole('textbox',{name:'Internal notes'});
        fireEvent.change(notes,{target:{value:'New note'}});
        fireEvent.click(screen.getByRole('button',{name:'Save changes'}));
        await waitFor(()=>expect(mock.update).toHaveBeenCalledWith('counselling','fixture',{status:'confirmed',scheduledAt:'2027-01-03T10:30',internalNotes:'New note'}));
        rerender(<ResourceForm {...props} initialValues={{...old,internalNotes:'New note'}}/>);
        await waitFor(()=>expect(screen.queryByRole('alert')).not.toBeInTheDocument());
        expect(screen.getByRole('button',{name:'Save changes'})).toBeEnabled();
        fireEvent.change(notes,{target:{value:'Next note'}});
        fireEvent.click(screen.getByRole('button',{name:'Save changes'}));
        await waitFor(()=>expect(mock.update).toHaveBeenCalledTimes(2));
    });
    it('allows identical snapshot refresh but blocks new booking identity with identical fields',()=>{
        const {rerender}=render(<ResourceForm {...props}/>);
        rerender(<ResourceForm {...props} initialValues={{...old}}/>);
        expect(screen.getByRole('button',{name:'Save changes'})).toBeEnabled();
        rerender(<ResourceForm {...props} docId="other"/>);
        expect(screen.getByRole('button',{name:'Save changes'})).toBeDisabled();
    });
    it('leaves other resources unchanged and does not apply the booking edit guard during create',()=>{
        const {rerender}=render(<ResourceForm {...props} resource={{...resource,key:'news'}}/>);
        rerender(<ResourceForm {...props} resource={{...resource,key:'news'}} initialValues={refreshed}/>);
        expect(screen.getByRole('button',{name:'Save changes'})).toBeEnabled();
        rerender(<ResourceForm {...props} mode="create" docId={undefined} initialValues={refreshed}/>);
        expect(screen.getByRole('button',{name:'Create booking'})).toBeEnabled();
    });
});
