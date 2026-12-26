import {beforeEach,describe,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({actor:vi.fn(),rate:vi.fn(),mutate:vi.fn(),authorize:vi.fn(),audit:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({getCurrentActor:m.actor}));
vi.mock('@/lib/rate-limit',()=>({rateLimit:m.rate}));
vi.mock('@/services/admin/evidence-response.service',()=>({authorizeEvidenceResponse:m.authorize,mutateEvidenceResponse:m.mutate}));
vi.mock('@/services/audit.service',()=>({recordAudit:m.audit}));
import {changeEvidenceResponseAction} from '@/actions/admin/evidence-response.actions';
import {AuthorizationError} from '@/lib/auth/rbac';
const actor={id:'a'.repeat(24),roles:['college_manager'],permissions:['college.update']};
const input={operation:'stage',selection:{collegeSlug:'college',programmeId:null,topic:'fees'},expectedRevision:0,response:{kind:'source_link',sourceUrl:'https://iitm.ac.in/fees.pdf',reviewedOn:'2026-12-26'}};
beforeEach(()=>{vi.resetAllMocks();m.actor.mockResolvedValue(actor);m.rate.mockResolvedValue({success:true});m.mutate.mockResolvedValue({scope:{collegeId:'b'.repeat(24),programmeId:null,topic:'fees'},result:{revision:1,draft:input.response,published:null}});});
describe('evidence response server action boundary',()=>{
 it('derives actor from session and audits only public scope/status, not URL or owner',async()=>{
  expect(await changeEvidenceResponseAction(input)).toMatchObject({ok:true,data:{published:null}});expect(m.authorize).toHaveBeenCalledWith(actor,'stage');
  expect(m.mutate).toHaveBeenCalledWith(actor,input);expect(JSON.stringify(m.rate.mock.calls)).not.toContain(actor.id);
  expect(m.audit).toHaveBeenCalledWith(expect.objectContaining({action:'EvidenceResponse.stage',entity:'College',newValues:{programmeReference:null,topic:'fees',revision:1,kind:'source_link'}}));
  expect(JSON.stringify(m.audit.mock.calls)).not.toContain(input.response.sourceUrl);
 });
 it('denies guest, inappropriate permission, injected owner/private note, and throttled requests',async()=>{
  m.actor.mockResolvedValueOnce(null);expect(await changeEvidenceResponseAction(input)).toMatchObject({ok:false,code:'UNAUTHENTICATED'});
  expect(await changeEvidenceResponseAction({...input,owner:'private'})).toMatchObject({ok:false,code:'VALIDATION'});
  m.authorize.mockImplementationOnce(()=>{throw new AuthorizationError();});expect(await changeEvidenceResponseAction(input)).toMatchObject({ok:false,code:'FORBIDDEN'});
  m.rate.mockResolvedValueOnce({success:false});expect(await changeEvidenceResponseAction(input)).toMatchObject({ok:false,code:'RATE_LIMITED'});
  expect(m.mutate).not.toHaveBeenCalled();expect(m.audit).not.toHaveBeenCalled();
 });
});
