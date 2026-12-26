import {beforeEach,describe,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({actor:vi.fn(),rate:vi.fn(),mutate:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({getCurrentActor:m.actor}));
vi.mock('@/lib/rate-limit',()=>({rateLimit:m.rate}));
vi.mock('@/db/repositories/evidence-requests.repository',()=>({mutateOwnedEvidenceRequests:m.mutate}));
import {saveEvidenceRequestAction} from '@/actions/evidence-requests.actions';
const owner='a'.repeat(24),input={operation:'request',savedId:'b'.repeat(24),expectedRevision:0,selection:{scope:'college',programmeId:null},topic:'fees'};
beforeEach(()=>{vi.resetAllMocks();m.actor.mockResolvedValue({id:owner});m.rate.mockResolvedValue({success:true});m.mutate.mockResolvedValue({revision:1,entries:[]});});
describe('evidence request authentication and rate limits',()=>{
 it('uses only live owner, fixed topic and hashed rate-limit identity',async()=>{
  expect(await saveEvidenceRequestAction(input)).toMatchObject({ok:true});expect(m.mutate).toHaveBeenCalledWith(owner,input);expect(JSON.stringify(m.rate.mock.calls)).not.toContain(owner);
 });
 it('rejects guest, injected private data, throttled and stale request',async()=>{
  m.actor.mockResolvedValueOnce(null);expect(await saveEvidenceRequestAction(input)).toMatchObject({ok:false,code:'UNAUTHENTICATED'});
  expect(await saveEvidenceRequestAction({...input,selection:{...input.selection,contact:'private'}})).toMatchObject({ok:false,code:'VALIDATION'});
  m.rate.mockResolvedValueOnce({success:false});expect(await saveEvidenceRequestAction(input)).toMatchObject({ok:false,code:'RATE_LIMITED'});
  expect(m.mutate).not.toHaveBeenCalled();m.mutate.mockResolvedValueOnce(null);expect(await saveEvidenceRequestAction(input)).toMatchObject({ok:false,code:'CONFLICT'});
 });
});
