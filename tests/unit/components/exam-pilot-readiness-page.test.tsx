// @vitest-environment jsdom
import {act,cleanup,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({require:vi.fn(),check:vi.fn(),redirect:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:mocks.require}));
vi.mock('@/services/admin/exam-pilot-readiness.service',()=>({getExamPilotReadiness:mocks.check}));
vi.mock('next/navigation',()=>({redirect:mocks.redirect}));
vi.mock('@/components/admin/admin-page-header',()=>({AdminPageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
import Page from '@/app/admin/exams/source-review/pilot/page';
import {compareExamPilotReadiness} from '@/lib/admin/exam-pilot-readiness';
const actor={roles:['exam_manager'],permissions:['exam.read','exam.manage']};
beforeEach(()=>{mocks.require.mockResolvedValue(actor);mocks.check.mockResolvedValue(compareExamPilotReadiness([],[]));mocks.redirect.mockImplementation(()=>{throw Error('Redirect denied');});});
afterEach(cleanup);
it('requires both permissions, never starts database read for default or repeated check',async()=>{
 mocks.require.mockResolvedValueOnce({...actor,permissions:['exam.read']});
 await expect(Page({searchParams:Promise.resolve({check:'1'})})).rejects.toThrow('Redirect denied');
 expect(mocks.redirect).toHaveBeenCalledWith('/403');expect(mocks.check).not.toHaveBeenCalled();
 await Page({searchParams:Promise.resolve({})});
 await Page({searchParams:Promise.resolve({check:['1','1']})});
 expect(mocks.check).not.toHaveBeenCalled();
});
it('explicit check renders only no-checked-collision status with nontransactional no-clearance guidance',async()=>{
 const view=await Page({searchParams:Promise.resolve({check:'1'})});
 await act(async()=>{render(view);});
 expect(mocks.check).toHaveBeenCalledWith(actor);
 expect(await screen.findByRole('heading',{name:'Exam identity pilot readiness'})).toBeVisible();
 expect(screen.getByText(/does not inspect database privileges/)).toBeVisible();
 expect(screen.getByText(/No checked collision is not approval/)).toBeVisible();
 // No stored IDs, names, import links, or mutation buttons.
 expect(screen.queryByRole('button',{name:/import|publish/i})).toBeNull();
});
it('explicit unavailable check shows no fabricated blocked/no-collision totals',async()=>{
 mocks.check.mockResolvedValueOnce({available:false,reason:'unreviewable_identity'});
 const view=await Page({searchParams:Promise.resolve({check:'1'})});
 await act(async()=>{render(view);});
 expect(await screen.findByText(/At least one identity projection or source marker could not be safely reviewed/)).toBeVisible();
 expect(screen.getByText(/No blocked or no-collision counts have been inferred/)).toBeVisible();
});
