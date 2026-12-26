import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({actor:vi.fn(),redirect:vi.fn(),form:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({getCurrentActor:mock.actor}));
vi.mock('@/lib/auth',()=>({authProviders:{google:true}}));
vi.mock('next/navigation',()=>({redirect:mock.redirect}));
vi.mock('@/components/auth/login-form',()=>({LoginForm:(props:unknown)=>{mock.form(props);return <p>Sign in form</p>;}}));
import LoginPage from '@/app/(auth)/login/page';
beforeEach(()=>{vi.resetAllMocks();mock.actor.mockResolvedValue(null);});
describe('login page query boundary',()=>{
    it('does not render raw capability/external callback or ambiguous query array',async()=>{
        for(const callbackUrl of ['https://evil.example.com','/reset-password#token=PRIVATE',['/dashboard','/admin']]){
            renderToStaticMarkup(await LoginPage({searchParams:Promise.resolve({callbackUrl})}));
            expect(mock.form).toHaveBeenLastCalledWith({callbackUrl:'/account',googleEnabled:true});
        }
    });
    it('already signed-in user can return to reviewed intended path or role home without rendering login',async()=>{
        mock.actor.mockResolvedValue({roles:['student']});
        mock.redirect.mockImplementation(()=>{throw new Error('REDIRECT');});
        await expect(LoginPage({searchParams:Promise.resolve({callbackUrl:'/compare-colleges?colleges=first,second&share=SECRET'})})).rejects.toThrow('REDIRECT');
        expect(mock.redirect).toHaveBeenLastCalledWith('/compare-colleges?colleges=first,second');
        await expect(LoginPage({searchParams:Promise.resolve({callbackUrl:'javascript:alert(1)'})})).rejects.toThrow('REDIRECT');
        expect(mock.redirect).toHaveBeenLastCalledWith('/dashboard');
        expect(mock.form).not.toHaveBeenCalled();
    });
});
