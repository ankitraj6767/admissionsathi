// @vitest-environment jsdom
import {act,cleanup,render,screen} from '@testing-library/react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const mocks=vi.hoisted(()=>({require:vi.fn(),check:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:mocks.require}));
vi.mock('@/services/admin/exam-source-review.service',()=>({getExamSourceReview:mocks.check}));
vi.mock('@/components/admin/admin-page-header',()=>({AdminPageHeader:({title}:{title:string})=><h1>{title}</h1>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
import Page from '@/app/admin/exams/source-review/page';
import {EXAM_SOURCE_COHORTS} from '@/lib/admin/exam-source-review';
beforeEach(()=>{mocks.require.mockResolvedValue({roles:['exam_manager'],permissions:['exam.read','exam.manage']});});
afterEach(cleanup);
it('authorized manager sees only 20 actual legacy cohort previews, newer sources offline only, no apply instructions',async()=>{
 const view=await Page({searchParams:Promise.resolve({})});
 const {container}=render(view);await act(async()=>{});
 const commands=Array.from(container.querySelectorAll('code')).map(n=>n.textContent??'');
 expect(commands).toHaveLength(40);
 expect(commands).toContain('node scripts/import-verified-exam-identities.mjs --offline --cohort 20');
 expect(commands.some(c=>/--cohort (?:2[1-9]|[3-9]\d)/.test(c))).toBe(false);
 expect(commands.some(c=>/--apply/.test(c))).toBe(false);
 const newer=EXAM_SOURCE_COHORTS.filter(c=>c.cohort>20);
 expect(screen.getByText(new RegExp('other '+newer.length+' cohorts.*'+newer.reduce((n,c)=>n+c.identities,0).toLocaleString('en-IN')+'.*remain source-only'))).toBeVisible();
 expect(screen.getByRole('link',{name:'Review exact 13-identity draft pilot'})).toBeVisible();expect(mocks.check).not.toHaveBeenCalled();
});
it('exam.read-only staff see source overview but neither pilot link nor privileged operator commands',async()=>{
 mocks.require.mockResolvedValueOnce({roles:['exam_manager'],permissions:['exam.read']});
 const view=await Page({searchParams:Promise.resolve({})});
 const {container}=render(view);await act(async()=>{});
 expect(container.querySelectorAll('code')).toHaveLength(0);
 expect(screen.queryByRole('link',{name:'Review exact 13-identity draft pilot'})).toBeNull();
 expect(screen.getByText(/Operator preview commands require exam.manage/)).toBeVisible();
 expect(mocks.check).not.toHaveBeenCalled();
});
