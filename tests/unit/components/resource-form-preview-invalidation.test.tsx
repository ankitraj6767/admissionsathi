// @vitest-environment jsdom
import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {beforeEach,describe,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({preview:vi.fn(),update:vi.fn(),create:vi.fn(),remove:vi.fn()}));
vi.mock('@/actions/admin/publication-preflight.actions',()=>({previewPublicationAction:mocks.preview}));
vi.mock('@/actions/admin/crud.actions',()=>({createResourceAction:mocks.create,updateResourceAction:mocks.update,deleteResourceAction:mocks.remove}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:vi.fn(),push:vi.fn()})}));
import {ResourceForm} from '@/components/admin/resource-form';
const resource={key:'articles',label:'Articles',labelSingular:'Article',titleField:'title',fields:[
    {name:'title',label:'Title',type:'text' as const,required:true},
    {name:'seo.title',label:'SEO title',type:'text' as const},
    {name:'categories',label:'Categories',type:'multiselect' as const,options:['One','Two']},
    {name:'author',label:'Author',type:'reference' as const,refModel:'User'},
]};
const initial={title:'Initial',seo:{title:'Initial SEO'},categories:['One'],author:'a'};
const props={resource,mode:'edit' as const,docId:'fixture',initialValues:initial,referenceOptions:{author:[{label:'Author A',value:'a'}]},canDelete:false};
const report={mode:'unsaved',storedStatus:'draft',candidateStatus:'draft',deployment:'immutable',schemaChecked:true,findings:[]};
beforeEach(()=>{vi.resetAllMocks();mocks.preview.mockResolvedValue({ok:true,data:report});});
const review=async()=>{const button=await screen.findByRole('button',{name:'Review unsaved form'});await waitFor(()=>expect(button).not.toBeDisabled());fireEvent.click(button);};
const stale=()=>screen.getByText(/Rerun Review unsaved form/);
describe('article publication preview snapshot integrity',()=>{
    it('invalidates a displayed review after dotted or controlled field edit and reruns exact updated payload',async()=>{
        render(<ResourceForm {...props}/>);
        await review();await screen.findByText('Unsaved form snapshot');
        fireEvent.change(screen.getByLabelText('SEO title'),{target:{value:'Changed SEO'}});
        expect(stale()).toBeInTheDocument();expect(screen.queryByText('Unsaved form snapshot')).not.toBeInTheDocument();
        await review();await screen.findByText('Unsaved form snapshot');
        expect(mocks.preview).toHaveBeenLastCalledWith('articles','fixture',expect.objectContaining({'seo.title':'Changed SEO'}));
        const categories=screen.getByLabelText('Categories') as HTMLSelectElement;
        categories.options[0]!.selected=false;categories.options[1]!.selected=true;fireEvent.change(categories);
        expect(screen.queryByText('Unsaved form snapshot')).not.toBeInTheDocument();expect(stale()).toBeInTheDocument();
        await review();await screen.findByText('Unsaved form snapshot');
        expect(mocks.preview).toHaveBeenLastCalledWith('articles','fixture',expect.objectContaining({categories:['Two']}));
        expect(mocks.update).not.toHaveBeenCalled();expect(mocks.create).not.toHaveBeenCalled();expect(mocks.remove).not.toHaveBeenCalled();
    });
    it('discards delayed stale response instead of rendering schema-checked old snapshot; fresh rerun works',async()=>{
        let resolve!:(result:unknown)=>void;
        mocks.preview.mockReturnValueOnce(new Promise(result=>{resolve=result;}));
        render(<ResourceForm {...props}/>);
        await review();fireEvent.change(screen.getByLabelText(/^Title/),{target:{value:'Changed while reviewing'}});
        expect(stale()).toBeInTheDocument();
        await act(async()=>resolve({ok:true,data:report}));
        expect(screen.queryByText('Unsaved form snapshot')).not.toBeInTheDocument();
        await waitFor(()=>expect(screen.getByRole('button',{name:'Review unsaved form'})).not.toBeDisabled());
        await review();await screen.findByText('Unsaved form snapshot');
        expect(mocks.preview).toHaveBeenLastCalledWith('articles','fixture',expect.objectContaining({title:'Changed while reviewing'}));
        expect(screen.queryByText(/Rerun Review unsaved form/)).not.toBeInTheDocument();
    });
    it('invalidates reports on new record, permission, or committed data context without any save',async()=>{
        const {rerender}=render(<ResourceForm {...props}/>);
        await review();await screen.findByText('Unsaved form snapshot');
        rerender(<ResourceForm {...props} lockedReferenceFields={['author']}/>);
        expect(stale()).toBeInTheDocument();expect(screen.queryByText('Unsaved form snapshot')).not.toBeInTheDocument();
        await review();await screen.findByText('Unsaved form snapshot');
        expect(mocks.preview.mock.lastCall?.[2]).not.toHaveProperty('author');
        rerender(<ResourceForm {...props} lockedReferenceFields={['author']} initialValues={{...initial,title:'New saved snapshot'}}/>);
        expect(screen.queryByText('Unsaved form snapshot')).not.toBeInTheDocument();
        await review();await screen.findByText('Unsaved form snapshot');
        rerender(<ResourceForm {...props} docId="next" lockedReferenceFields={['author']}/>);
        expect(screen.queryByText('Unsaved form snapshot')).not.toBeInTheDocument();expect(mocks.update).not.toHaveBeenCalled();
    });
    it('discards delayed review after permission context changes even without a form edit',async()=>{
        let resolve!:(result:unknown)=>void;
        mocks.preview.mockReturnValueOnce(new Promise(result=>{resolve=result;}));
        const {rerender}=render(<ResourceForm {...props}/>);
        await review();
        rerender(<ResourceForm {...props} lockedReferenceFields={['author']}/>);
        await act(async()=>resolve({ok:true,data:report}));
        expect(stale()).toBeInTheDocument();
        expect(screen.queryByText('Unsaved form snapshot')).not.toBeInTheDocument();
        await review();await screen.findByText('Unsaved form snapshot');
        expect(mocks.preview.mock.lastCall?.[2]).not.toHaveProperty('author');
    });
});
