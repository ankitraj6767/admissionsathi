import {renderToStaticMarkup} from 'react-dom/server';
import {describe,it,expect,vi,beforeEach} from 'vitest';
const m=vi.hoisted(()=>({require:vi.fn(),preview:vi.fn(),summary:vi.fn(),redirect:vi.fn((p:string)=>{throw Error(p);})}));
vi.mock('@/lib/auth/session',()=>({requirePermissionPage:m.require}));
vi.mock('next/navigation',()=>({redirect:m.redirect}));
vi.mock('@/services/admin/ugc-intake-preview.service',()=>({getUgcIntakePreview:m.preview}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props}>{children}</a>}));
vi.mock('@/lib/admin/ugc-additional-eight-summary',async()=>{const a=await vi.importActual<typeof import('@/lib/admin/ugc-additional-eight-summary')>('@/lib/admin/ugc-additional-eight-summary');m.summary.mockImplementation(a.getUgcAdditionalEightSummary);return {...a,getUgcAdditionalEightSummary:m.summary};});
import Page from '@/app/admin/catalogue-quality/ugc-intake/additional-source-review/page';
import Intake from '@/app/admin/catalogue-quality/ugc-intake/page';
const actor={roles:['college_manager'],permissions:['college.read','college.create']};
describe('dedicated UGC eight source-only admin review',()=>{
 beforeEach(()=>m.require.mockResolvedValue(actor));
 it('checks read via staff guard and create before source summary',async()=>{
  m.require.mockResolvedValueOnce({...actor,permissions:['college.read']});
  await expect(Page()).rejects.toThrow('/403');
  expect(m.require).toHaveBeenCalledWith('college.read');expect(m.summary).not.toHaveBeenCalled();expect(m.preview).not.toHaveBeenCalled();
 });
 it('renders fixed source scopes, 8 mandatory reference blockers, exact links and honest public observation',async()=>{
  const html=renderToStaticMarkup(await Page());
  for(const t of ['2,807','Bodoland University','ATLAS SkillTech University','State and City references unresolved','not proof of all-status database absence','Not a count of live profiles','7 other prior source shortlist entries withheld','https://buniv.edu.in/contactus.php','https://sdmuniversity.edu.in/about/overview'])expect(html).toContain(t);
  expect(html.match(/State and City references unresolved/g)).toHaveLength(8);
  expect(html).not.toContain('<form');expect(html).not.toContain('--apply');expect(m.preview).not.toHaveBeenCalled();
 });
 it('unavailable source report shows no inferred counts',async()=>{
  m.summary.mockReturnValueOnce(null);
  const html=renderToStaticMarkup(await Page());expect(html).toContain('Exact reviewed report unavailable');expect(html).not.toContain('2,807');expect(html).not.toContain('Bodoland University');
 });
 it('link from existing guarded UGC intake is static, preserves fixed pilot and no automatic check',async()=>{
  const html=renderToStaticMarkup(await Intake({searchParams:Promise.resolve({})}));
  expect(html).toContain('/admin/catalogue-quality/ugc-intake/additional-source-review');
  expect(html).toContain('/admin/catalogue-quality/ugc-intake/pilot');expect(m.preview).not.toHaveBeenCalled();expect(m.summary).not.toHaveBeenCalled();
  m.require.mockResolvedValueOnce({...actor,permissions:['college.read']});
  await expect(Intake({searchParams:Promise.resolve({})})).rejects.toThrow('/403');
 });
});
