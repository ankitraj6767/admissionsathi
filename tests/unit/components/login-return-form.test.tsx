// @vitest-environment jsdom
import { act,fireEvent,render,screen } from '@testing-library/react';
import { beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({login:vi.fn(),google:vi.fn(),push:vi.fn(),refresh:vi.fn(),flush:vi.fn()}));
vi.mock('@/actions/auth.actions',()=>({loginAction:mock.login,googleSignInAction:mock.google}));
vi.mock('@/lib/analytics/client',()=>({flushFirstParty:mock.flush}));
vi.mock('next/navigation',()=>({useRouter:()=>({push:mock.push,refresh:mock.refresh})}));
import { LoginForm } from '@/components/auth/login-form';
beforeEach(()=>{vi.resetAllMocks();});
describe('login form defense in depth',()=>{
    it('does not reflect unsafe callback to credentials or provider form; rejects unsafe returned client redirect',async()=>{
        mock.login.mockResolvedValue({ok:true,data:{redirectTo:'javascript:alert(1)'}});
        const {container}=render(<LoginForm callbackUrl="/reset-password#token=PRIVATE" googleEnabled/>);
        expect([...container.querySelectorAll<HTMLInputElement>('input[name="callbackUrl"]')].map(input=>input.value)).toEqual(['/account','/account']);
        fireEvent.change(screen.getByLabelText(/Email address/),{target:{value:'student@example.com'}});
        fireEvent.change(screen.getByLabelText(/Password/),{target:{value:'ExamplePass1'}});
        await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Sign in'})));
        expect(mock.login).toHaveBeenCalledWith(expect.objectContaining({callbackUrl:'/account'}));
        expect(mock.push).toHaveBeenCalledExactlyOnceWith('/account');
        expect(mock.refresh).toHaveBeenCalledOnce();
    });
    it('passes only reviewed selected public slugs to both sign-in forms',()=>{
        const {container}=render(<LoginForm callbackUrl="/compare-colleges?colleges=first,second&share=PRIVATE" googleEnabled/>);
        const values=[...container.querySelectorAll<HTMLInputElement>('input[name="callbackUrl"]')].map(input=>input.value);
        expect(values).toEqual(['/compare-colleges?colleges=first,second','/compare-colleges?colleges=first,second']);
        expect(container.innerHTML).not.toContain('PRIVATE');
    });
});
