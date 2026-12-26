// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://app.example.com/compare-colleges?share=PRIVATE_PREVIOUS_TOKEN"}
import { act,fireEvent,render,screen } from '@testing-library/react';
import { beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({save:vi.fn()}));
vi.mock('@/actions/comparison.actions',()=>({saveComparisonAction:mock.save}));
import { OwnerExpiringShare } from '@/components/colleges/owner-expiring-share';
const token='c1_'+'a'.repeat(43),expiresAt='2030-01-02T00:00:00.000Z';
const names={one:'College One',two:'College Two'};
const element=(status:'signed-in'|'guest'|'unavailable'='signed-in')=><OwnerExpiringShare slugs={['one','two']} names={names} accountStatus={status}/>;
beforeEach(()=>{vi.resetAllMocks();mock.save.mockResolvedValue({ok:true,data:{shareId:token,expiresAt}});});
function review(){fireEvent.click(screen.getByRole('button',{name:'Review expiring link'}));}
async function create(){await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Create 30-day comparison link'})));}
describe('explicit account expiring comparison share',()=>{
    it('does not auto-create or copy, shows exact reviewed names, copies URL once only on explicit click and hides without creating again',async()=>{
        const old=Object.getOwnPropertyDescriptor(navigator,'clipboard');
        const clipboard={writeText:vi.fn().mockResolvedValue(undefined)};
        Object.defineProperty(navigator,'clipboard',{configurable:true,value:clipboard});
        const fetch=vi.spyOn(globalThis,'fetch');
        const storage=vi.spyOn(Storage.prototype,'setItem');
        try{
            render(element());expect(mock.save).not.toHaveBeenCalled();
            review();expect(screen.getByText('College One')).toBeInTheDocument();expect(screen.getByText('College Two')).toBeInTheDocument();
            expect(mock.save).not.toHaveBeenCalled();
            await create();
            expect(mock.save).toHaveBeenCalledExactlyOnceWith({slugs:['one','two'],ownerOnly:true});
            const url='https://app.example.com/compare-colleges?share='+token;
            expect(screen.getByLabelText('New expiring comparison URL')).toHaveValue(url);
            expect(clipboard.writeText).not.toHaveBeenCalled();
            await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Copy expiring link'})));
            expect(clipboard.writeText).toHaveBeenCalledExactlyOnceWith(url);
            expect(screen.getByRole('link',{name:'Manage and revoke account links →'})).toHaveAttribute('href','/dashboard/comparison-shares');
            fireEvent.click(screen.getByRole('button',{name:'Hide link'}));
            expect(screen.queryByLabelText('New expiring comparison URL')).not.toBeInTheDocument();
            expect(screen.queryByRole('button',{name:'Review expiring link'})).not.toBeInTheDocument();
            expect(mock.save).toHaveBeenCalledOnce();expect(fetch).not.toHaveBeenCalled();expect(storage).not.toHaveBeenCalled();
        }finally{fetch.mockRestore();storage.mockRestore();if(old)Object.defineProperty(navigator,'clipboard',old);else Reflect.deleteProperty(navigator,'clipboard');}
    });
    it('guest or unavailable account cannot initiate creation, login keeps only selected public slugs',()=>{
        const view=render(element('guest'));
        expect(screen.getByRole('link',{name:'Sign in to create an expiring link'})).toHaveAttribute('href','/login?callbackUrl=%2Fcompare-colleges%3Fcolleges%3Done%2Ctwo');
        expect(screen.queryByRole('button',{name:'Review expiring link'})).not.toBeInTheDocument();
        view.rerender(element('unavailable'));
        expect(screen.getByText(/Account status could not be confirmed/)).toBeInTheDocument();
        expect(mock.save).not.toHaveBeenCalled();
    });
    it('blocks rapid duplicate creation while pending and does not show late token in a remounted selection',async()=>{
        let resolve!: (value:unknown)=>void;
        mock.save.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
        const view=render(<OwnerExpiringShare key="old" slugs={['one','two']} names={names} accountStatus="signed-in"/>);
        review();
        const button=screen.getByRole('button',{name:'Create 30-day comparison link'});
        fireEvent.click(button);fireEvent.click(button);
        expect(mock.save).toHaveBeenCalledOnce();
        view.rerender(<OwnerExpiringShare key="old" slugs={['three','four']} names={{}} accountStatus="signed-in"/>);
        await act(async()=>resolve({ok:true,data:{shareId:token,expiresAt}}));
        expect(screen.queryByLabelText('New expiring comparison URL')).not.toBeInTheDocument();
        expect(screen.getByRole('button',{name:'Review expiring link'})).toBeInTheDocument();
        view.rerender(<OwnerExpiringShare key="old" slugs={['one','two']} names={names} accountStatus="signed-in"/>);
        expect(screen.queryByLabelText('New expiring comparison URL')).not.toBeInTheDocument();
    });
    it('uncertain failure or unexpected guest proof never leaks token or auto retries',async()=>{
        mock.save.mockRejectedValueOnce(new Error('PRIVATE_PREVIOUS_TOKEN'));
        const view=render(element());review();await create();
        expect(screen.getByRole('alert')).toHaveTextContent('Could not confirm whether');
        expect(screen.queryByRole('button',{name:'Review expiring link'})).not.toBeInTheDocument();
        view.unmount();
        mock.save.mockResolvedValueOnce({ok:true,data:{shareId:token,expiresAt,revocationProof:'NEVER_SHOW_GUEST_PROOF'}});
        const second=render(element());review();await create();
        expect(screen.getByRole('alert')).toHaveTextContent('could not be safely displayed');
        expect(second.container.innerHTML).not.toContain('NEVER_SHOW_GUEST_PROOF');
        expect(second.container.innerHTML).not.toContain(token);
        expect(mock.save).toHaveBeenCalledTimes(2);
    });
});
