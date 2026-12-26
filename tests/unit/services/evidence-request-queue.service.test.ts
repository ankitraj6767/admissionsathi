import {describe,it,expect,vi} from 'vitest';
const read=vi.hoisted(()=>vi.fn());vi.mock('@/db/repositories/evidence-request-queue.repository',()=>({readCollegeEvidenceRequestQueue:read}));
import {getEvidenceRequestQueue} from '@/services/admin/evidence-request-queue.service';
describe('admin evidence queue permission',()=>{
 it('requires staff college update explicitly; rejects student, read-only and denied actor before reads',async()=>{
  for(const actor of [{roles:['student'],permissions:['college.update']},{roles:['college_manager'],permissions:['college.read']},{roles:['admin'],permissions:[]}])await expect(getEvidenceRequestQueue(actor,'college')).rejects.toThrow();
  expect(read).not.toHaveBeenCalled();
 });
 it('does not infer zero if index or DB unavailable',async()=>{
  const actor={roles:['college_manager'],permissions:['college.update']};read.mockRejectedValueOnce(new Error('missing index'));
  expect(await getEvidenceRequestQueue(actor,'college')).toEqual({status:'unavailable'});
  read.mockResolvedValueOnce({collegeName:'College',slug:'college',rows:[],more:false});expect(await getEvidenceRequestQueue(actor,'college')).toMatchObject({status:'ready'});
 });
});
