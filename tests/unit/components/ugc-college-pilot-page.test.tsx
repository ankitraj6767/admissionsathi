// @vitest-environment jsdom
import {act,cleanup,render,screen} from '@testing-library/react';
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
const mocks=vi.hoisted(()=>({require:vi.fn(),check:vi.fn(),redirect:vi.fn((url:string)=>{throw new Error(url);})}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:mocks.require}));
vi.mock('@/services/admin/ugc-college-pilot-readiness.service',()=>({getUgcCollegePilotReadiness:mocks.check}));
vi.mock('next/navigation',()=>({redirect:mocks.redirect}));
vi.mock('@/components/admin/admin-page-header',()=>({AdminPageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/admin/ugc-college-pilot-download',()=>({UgcCollegePilotDownload:({sourceJson}:{sourceJson:string})=><pre data-testid="source-only-export">{sourceJson}</pre>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:{href:string;children:React.ReactNode})=><a href={href}>{children}</a>}));
import Page from '@/app/admin/catalogue-quality/ugc-intake/pilot/page';
import {getUgcCollegePilotSourceHandoff} from '@/lib/admin/ugc-college-pilot-readiness';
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
 it('downloads the identical public source packet before and after an optional comparison',async()=>{
  const before=await Page({searchParams:Promise.resolve({})});
  await act(async()=>{render(before);});
  const source=screen.getByTestId('source-only-export').textContent;
  expect(source).toBe(getUgcCollegePilotSourceHandoff());
  expect(mocks.check).not.toHaveBeenCalled();
  cleanup();
  mocks.check.mockResolvedValueOnce({available:true,blocked:13,noCheckedCollision:0,checked:{colleges:501,rankings:502,states:503,cities:504},rows:[]});
  const after=await Page({searchParams:Promise.resolve({check:'1'})});
  await act(async()=>{render(after);});
  expect(screen.getByTestId('source-only-export').textContent).toBe(source);
  expect(mocks.check).toHaveBeenCalledTimes(1);
  expect(JSON.parse(source!).onlineComparisonIncluded).toBe(false);
  expect(JSON.parse(source!)).not.toHaveProperty('checked');
 });
});
