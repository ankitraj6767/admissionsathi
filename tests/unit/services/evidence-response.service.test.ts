import {beforeEach,describe,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({scope:vi.fn(),queue:vi.fn(),read:vi.fn(),write:vi.fn()}));
vi.mock('@/db/repositories/evidence-response.repository',()=>({resolveResponseScope:m.scope,readResponseEditor:m.read,updateEvidenceResponse:m.write}));
vi.mock('@/db/repositories/evidence-request-queue.repository',()=>({readCollegeEvidenceRequestQueue:m.queue}));
import {authorizeEvidenceResponse,mutateEvidenceResponse,getEvidenceResponseEditor} from '@/services/admin/evidence-response.service';
const selection={collegeSlug:'college',programmeId:null,topic:'fees'} as const;
const editor={roles:['college_manager'],permissions:['college.update']},publisher={roles:['college_manager'],permissions:['college.update','college.publish']};
const stage={operation:'stage',selection,expectedRevision:0,response:{kind:'unresolved',sourceUrl:null,reviewedOn:'2026-12-26'}} as const;
const scope={id:'a'.repeat(64),programmeId:null,topic:'fees',collegeId:'a'.repeat(24)};
beforeEach(()=>{vi.resetAllMocks();m.scope.mockResolvedValue(scope);m.queue.mockResolvedValue({rows:[{programmeId:null,topic:'fees'}]});m.write.mockResolvedValue({revision:1,draft:stage.response,published:null});});
describe('evidence response editorial permissions',()=>{
 it('requires staff editor and separately publish authority for publishing/withdrawal',async()=>{
  for(const actor of [{roles:['student'],permissions:['college.update','college.publish']},{roles:['admin'],permissions:['college.read']},{roles:['admin'],permissions:['college.publish']}])expect(()=>authorizeEvidenceResponse(actor,'stage')).toThrow();
  await expect(mutateEvidenceResponse(editor,{operation:'publish',selection,expectedRevision:1})).rejects.toThrow();
  await expect(mutateEvidenceResponse(editor,{operation:'withdraw',selection,expectedRevision:1})).rejects.toThrow();
  expect(m.scope).not.toHaveBeenCalled();expect(m.write).not.toHaveBeenCalled();
 });
 it('stages only current exact aggregate scope and requires a current request for explicit publish',async()=>{
  expect(await mutateEvidenceResponse(editor,stage)).toMatchObject({result:{revision:1,draft:stage.response,published:null}});
  expect(m.write).toHaveBeenCalledWith(scope,stage);
  m.queue.mockResolvedValueOnce({rows:[]});expect(await mutateEvidenceResponse(publisher,{operation:'publish',selection,expectedRevision:1})).toBeNull();
  m.scope.mockResolvedValueOnce(null);expect(await getEvidenceResponseEditor(editor,selection)).toBeNull();
  expect(m.write).toHaveBeenCalledTimes(1);
 });
});
