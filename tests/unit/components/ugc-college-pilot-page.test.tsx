// @vitest-environment jsdom
import {act,cleanup,render,screen} from '@testing-library/react';
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
const mocks=vi.hoisted(()=>({require:vi.fn(),check:vi.fn(),redirect:vi.fn((url:string)=>{throw new Error(url);})}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:mocks.require}));
vi.mock('@/services/admin/ugc-college-pilot-readiness.service',()=>({getUgcCollegePilotReadiness:mocks.check}));
vi.mock('next/navigation',()=>({redirect:mocks.redirect}));
vi.mock('@/components/admin/admin-page-header',()=>({AdminPageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:{href:string;children:React.ReactNode})=><a href={href}>{children}</a>}));
import Page from '@/app/admin/catalogue-quality/ugc-intake/pilot/page';
describe('UGC pilot explicit page check',()=>{
 beforeEach(()=>{mocks.require.mockResolvedValue({roles:['college_manager'],permissions:['college.read','college.create']});mocks.check.mockResolvedValue({available:false,reason:'read_failed'});});
 afterEach(cleanup);
 it('default and duplicate check never trigger DB',async()=>{
  const view=await Page({searchParams:Promise.resolve({})});
  await act(async()=>{render(view);});
  expect(await screen.findByText(/Database not checked/)).toBeVisible();
  expect(screen.getByRole('button',{name:'Check protected identities and geography'})).toBeVisible();
  expect(mocks.check).not.toHaveBeenCalled();
  cleanup();
  const duplicate=await Page({searchParams:Promise.resolve({check:['1','1']})});
  await act(async()=>{render(duplicate);});expect(await screen.findByText(/Database not checked/)).toBeVisible();expect(mocks.check).not.toHaveBeenCalled();
 });
 it('exact explicit check only, and permission denial',async()=>{
  const view=await Page({searchParams:Promise.resolve({check:'1'})});
  await act(async()=>{render(view);});
  expect(await screen.findByText(/Database comparison unavailable/)).toBeVisible();
  expect(mocks.check).toHaveBeenCalledTimes(1);
  expect(mocks.require).toHaveBeenCalledWith('college.read');
  mocks.require.mockResolvedValue({roles:['college_manager'],permissions:['college.read']});
  await expect(Page({searchParams:Promise.resolve({check:'1'})})).rejects.toThrow('/403');
  expect(mocks.check).toHaveBeenCalledTimes(1);
 });
});
