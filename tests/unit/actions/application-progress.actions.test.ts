import {beforeEach,describe,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({actor:vi.fn(),rate:vi.fn(),save:vi.fn()}));
vi.mock('@/lib/auth/session',()=>({getCurrentActor:m.actor}));
vi.mock('@/lib/rate-limit',()=>({rateLimit:m.rate}));
vi.mock('@/db/repositories/application-progress.repository',()=>({mutateOwnedApplicationProgress:m.save}));
import {saveApplicationProgressAction} from '@/actions/application-progress.actions';
const id='a'.repeat(24),owner='b'.repeat(24),programmeId='c'.repeat(24);
const input={operation:'save',savedId:id,programmeId,expectedRevision:0,status:'considering',submittedOn:'',followUpOn:''} as const;
beforeEach(()=>{vi.resetAllMocks();m.actor.mockResolvedValue({id:owner});m.rate.mockResolvedValue({success:true});m.save.mockResolvedValue({revision:1,entries:[]});});
describe('authenticated application progress action',()=>{
 it('derives owner only from session and sends no raw account identity to limiter',async()=>{
  expect(await saveApplicationProgressAction(input)).toMatchObject({ok:true});
  expect(m.save).toHaveBeenCalledWith(owner,input);expect(JSON.stringify(m.rate.mock.calls)).not.toContain(owner);
 });
 it('blocks guest, injected owner, rate-limit and generic foreign/stale receipt',async()=>{
  m.actor.mockResolvedValueOnce(null);expect(await saveApplicationProgressAction(input)).toMatchObject({ok:false,code:'UNAUTHENTICATED'});
  expect(await saveApplicationProgressAction({...input,userId:'attacker'})).toMatchObject({ok:false,code:'VALIDATION'});
  m.rate.mockResolvedValueOnce({success:false});expect(await saveApplicationProgressAction(input)).toMatchObject({ok:false,code:'RATE_LIMITED'});
  expect(m.save).not.toHaveBeenCalled();
  m.save.mockResolvedValueOnce(null);expect(await saveApplicationProgressAction(input)).toMatchObject({ok:false,code:'CONFLICT'});
 });
});
