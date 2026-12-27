// @vitest-environment jsdom
import {act,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {beforeEach,describe,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({reorder:vi.fn(),toggle:vi.fn(),publish:vi.fn(),reset:vi.fn(),update:vi.fn(),refresh:vi.fn()}));
vi.mock('@/actions/admin/homepage.actions',()=>({reorderHomepageSectionsAction:mocks.reorder,toggleHomepageSectionAction:mocks.toggle,publishHomepageDraftAction:mocks.publish,resetHomepageSectionAction:mocks.reset,updateHomepageSectionAction:mocks.update}));
vi.mock('next/navigation',()=>({useRouter:()=>({refresh:mocks.refresh})}));
import {HomepageBuilder,type BuilderSection} from '@/components/admin/homepage-builder';
const sections:BuilderSection[]=[['hero','Hero'],['quick_actions','Quick actions'],['top_courses','Top courses']].map(([key,name],index)=>({key:key as BuilderSection['key'],name,isEnabled:true,displayOrder:index,config:{},hasUnpublishedChanges:false}));
beforeEach(()=>{vi.resetAllMocks();mocks.reorder.mockResolvedValue({ok:true,data:{order:[]},message:'Order saved'});});
function displayed(){return within(screen.getByRole('list')).getAllByRole('listitem').map(item=>within(item).getByText(/key:/).textContent);}
describe('homepage builder accessible order controls',()=>{
    it('keyboard moves a section, retains focus and announces position, saves exact order only after explicit Save',async()=>{
        render(<HomepageBuilder sections={sections}/>);
        const user=userEvent.setup();
        const move=screen.getByRole('button',{name:'Move Quick actions up'});
        move.focus();await user.keyboard('{Enter}');
        expect(displayed()).toEqual(['key: quick_actions','key: hero','key: top_courses']);
        expect(move).toHaveFocus();expect(move).toHaveAttribute('aria-disabled','true');
        expect(screen.getByText('Moved Quick actions to position 1 of 3. Save order to apply.')).toBeInTheDocument();
        expect(mocks.reorder).not.toHaveBeenCalled();
        await user.keyboard('{Enter}');
        expect(displayed()).toEqual(['key: quick_actions','key: hero','key: top_courses']);
        await user.click(screen.getByRole('button',{name:'Save order'}));
        await waitFor(()=>expect(mocks.reorder).toHaveBeenCalledExactlyOnceWith({order:['quick_actions','hero','top_courses']}));
    });
    it('first and last boundary buttons and invalid/self drop never reorder; existing drag works',()=>{
        render(<HomepageBuilder sections={sections}/>);
        const first=screen.getByRole('button',{name:'Move Hero up'}),last=screen.getByRole('button',{name:'Move Top courses down'});
        expect(first).toHaveAttribute('aria-disabled','true');expect(last).toHaveAttribute('aria-disabled','true');
        fireEvent.click(first);fireEvent.click(last);expect(displayed()).toEqual(['key: hero','key: quick_actions','key: top_courses']);
        const list=within(screen.getByRole('list')).getAllByRole('listitem');
        fireEvent.dragStart(list[0]);fireEvent.drop(list[0]);expect(displayed()).toEqual(['key: hero','key: quick_actions','key: top_courses']);
        fireEvent.dragStart(list[0]);fireEvent.drop(list[2]);expect(displayed()).toEqual(['key: quick_actions','key: top_courses','key: hero']);
        expect(mocks.reorder).not.toHaveBeenCalled();
    });
    it('guards pending duplicate order saves and movement, typed failure can retry',async()=>{
        let resolve!:(result:unknown)=>void;
        mocks.reorder.mockReturnValueOnce(new Promise(result=>{resolve=result;}));
        render(<HomepageBuilder sections={sections}/>);
        const save=screen.getByRole('button',{name:'Save order'});
        fireEvent.click(save);fireEvent.click(save);
        expect(mocks.reorder).toHaveBeenCalledOnce();
        const move=screen.getByRole('button',{name:'Move Hero down'});
        expect(move).toBeDisabled();fireEvent.click(move);
        expect(displayed()).toEqual(['key: hero','key: quick_actions','key: top_courses']);
        await act(async()=>resolve({ok:false,error:'Protected'}));
        expect(screen.getByRole('alert')).toHaveTextContent('Protected');
        await waitFor(()=>expect(save).not.toBeDisabled());
        fireEvent.click(save);await waitFor(()=>expect(mocks.reorder).toHaveBeenCalledTimes(2));
    });
    it('ambiguous save preserves order draft and requires review rather than retry',async()=>{
        mocks.reorder.mockRejectedValueOnce(new Error('Interrupted'));
        render(<HomepageBuilder sections={sections}/>);
        fireEvent.click(screen.getByRole('button',{name:'Move Hero down'}));fireEvent.click(screen.getByRole('button',{name:'Save order'}));
        await waitFor(()=>expect(screen.getByRole('alert')).toHaveTextContent('may already have been saved'));
        expect(displayed()).toEqual(['key: quick_actions','key: hero','key: top_courses']);
        expect(screen.getByRole('button',{name:'Save order'})).toBeDisabled();
        expect(screen.getByRole('button',{name:'Reload current homepage order'})).toBeInTheDocument();
        expect(mocks.reorder).toHaveBeenCalledOnce();
    });
});
