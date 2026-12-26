import { beforeEach,describe,expect,it,vi } from 'vitest';
const mock=vi.hoisted(()=>({signIn:vi.fn(),signOut:vi.fn(),rate:vi.fn(),redirect:vi.fn()}));
vi.mock('next-auth',()=>({AuthError:class AuthError extends Error { type='CredentialsSignin'; }}));
vi.mock('@/lib/auth',()=>({signIn:mock.signIn,signOut:mock.signOut}));
vi.mock('@/lib/rate-limit',()=>({RATE_LIMITS:{},rateLimit:mock.rate,clientFingerprint:vi.fn()}));
vi.mock('@/db/repositories/user.repository',()=>({createUser:vi.fn(),emailExists:vi.fn()}));
vi.mock('@/lib/auth/password',()=>({hashPassword:vi.fn()}));
vi.mock('@/services/audit.service',()=>({recordAudit:vi.fn()}));
vi.mock('@/services/notification.service',()=>({queueNotification:vi.fn()}));
vi.mock('next/navigation',()=>({redirect:mock.redirect}));
import { googleSignInAction,loginAction,requireLoginRedirect,signOutAction } from '@/actions/auth.actions';
beforeEach(()=>{vi.resetAllMocks();mock.rate.mockResolvedValue({success:true});mock.signIn.mockResolvedValue(undefined);});
const credentials={email:'student@example.com',password:'ExamplePass1'};
describe('credential and OAuth post-auth returns',()=>{
    it('credential action never hands arbitrary callback to client, without changing credential sign-in',async()=>{
        for(const callbackUrl of ['https://evil.example.com','javascript:alert(1)','//evil.example.com','/dashboard/../api/auth/signout']){
            expect(await loginAction({...credentials,callbackUrl})).toMatchObject({ok:true,data:{redirectTo:'/account'}});
        }
        expect(await loginAction({...credentials,callbackUrl:'/compare-colleges?colleges=first,second&share=PRIVATE'})).toMatchObject({ok:true,data:{redirectTo:'/compare-colleges?colleges=first,second'}});
        expect(mock.signIn.mock.calls.every(call=>JSON.stringify(call)===JSON.stringify(['credentials',{...credentials,redirect:false}]))).toBe(true);
    });
    it('Google action accepts only sanitized known return path, keeps provider flow and logout unchanged',async()=>{
        const safe=new FormData();safe.set('callbackUrl','/dashboard/notifications?view=unread&token=SECRET');
        const unsafe=new FormData();unsafe.set('callbackUrl','https://evil.example.com');
        await googleSignInAction(safe);await googleSignInAction(unsafe);await googleSignInAction();
        expect(mock.signIn.mock.calls).toEqual([
            ['google',{redirectTo:'/dashboard/notifications?view=unread'}],
            ['google',{redirectTo:'/account'}],['google',{redirectTo:'/account'}],
        ]);
        await signOutAction();expect(mock.signOut).toHaveBeenCalledExactlyOnceWith({redirectTo:'/'});
    });
    it('never forwards raw callback from a server login redirect helper',async()=>{
        mock.redirect.mockImplementation(()=>{throw new Error('REDIRECT');});
        await expect(requireLoginRedirect('/compare-colleges?share=SECRET&colleges=first,second')).rejects.toThrow('REDIRECT');
        expect(mock.redirect).toHaveBeenCalledExactlyOnceWith('/login?callbackUrl=%2Fcompare-colleges%3Fcolleges%3Dfirst%2Csecond');
    });
});
