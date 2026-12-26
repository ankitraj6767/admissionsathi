import {beforeEach,describe,it,expect,vi} from 'vitest';
import {Types} from 'mongoose';
const m=vi.hoisted(()=>({find:vi.fn(),query:vi.fn(),exists:vi.fn(),public:vi.fn(),update:vi.fn(),write:vi.fn(),source:vi.fn(),present:vi.fn(),connect:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:m.connect}));
vi.mock('@/db/models/system.model',()=>({SavedItem:{findOne:m.find,updateOne:m.update}}));
vi.mock('@/db/models/college.model',()=>({College:{exists:m.exists}}));
vi.mock('@/db/repositories/programme-comparison.repository',()=>({listProgrammeComparisonRecords:m.source}));
vi.mock('@/services/programme-comparison.service',()=>({comparisonProgrammeRecord:m.present}));
import {mutateOwnedEvidenceRequests} from '@/db/repositories/evidence-requests.repository';
const owner='a'.repeat(24),savedId='b'.repeat(24),programmeId='c'.repeat(24),college=new Types.ObjectId('d'.repeat(24));
const input={operation:'request',savedId,expectedRevision:0,selection:{scope:'programme',programmeId},topic:'cutoff'} as const;
beforeEach(()=>{vi.resetAllMocks();m.find.mockReturnValue({select:vi.fn().mockReturnThis(),maxTimeMS:vi.fn().mockReturnThis(),lean:vi.fn().mockReturnThis(),exec:m.query});m.query.mockResolvedValue({_id:savedId,entityId:college});m.exists.mockReturnValue({maxTimeMS:vi.fn().mockReturnThis(),exec:m.public});m.public.mockResolvedValue({_id:college});m.source.mockResolvedValue([{college}]);m.present.mockReturnValue({id:programmeId,programme:'Exact programme'});m.update.mockReturnValue({exec:m.write});m.write.mockResolvedValue({matchedCount:1});});
describe('owner-only evidence request repository',()=>{
 it('enforces exact saved college and programme with independent CAS',async()=>{
  expect(await mutateOwnedEvidenceRequests(owner,input)).toMatchObject({revision:1,entries:[{scope:'programme',programmeId,programmeName:'Exact programme',topic:'cutoff'}]});
  expect(m.find).toHaveBeenCalledWith({_id:savedId,user:owner,entityType:'college'});
  expect(m.exists.mock.calls[0][0]).toMatchObject({_id:college,status:'published',isDeleted:{$ne:true}});
  expect(m.update.mock.calls[0][0]).toEqual({_id:savedId,user:owner,entityType:'college',entityId:college,evidenceRequests:{$exists:false}});
 });
 it('denies foreign, malformed array identity, unpublished college, wrong programme and stale revision',async()=>{
  m.query.mockResolvedValueOnce(null);expect(await mutateOwnedEvidenceRequests(owner,input)).toBeNull();
  m.query.mockResolvedValueOnce({_id:savedId,entityId:[college]});expect(await mutateOwnedEvidenceRequests(owner,input)).toBeNull();
  m.public.mockResolvedValueOnce(null);expect(await mutateOwnedEvidenceRequests(owner,input)).toBeNull();
  m.source.mockResolvedValueOnce([{college:new Types.ObjectId()}]);expect(await mutateOwnedEvidenceRequests(owner,input)).toBeNull();
  m.query.mockResolvedValueOnce({_id:savedId,entityId:college,evidenceRequests:{revision:1,entries:[]}});expect(await mutateOwnedEvidenceRequests(owner,input)).toBeNull();
  expect(m.update).not.toHaveBeenCalled();
 });
 it('rejects missing programme ID without querying programme records',async()=>{
  expect(await mutateOwnedEvidenceRequests(owner,{...input,selection:{scope:'programme',programmeId:null}} as unknown as typeof input)).toBeNull();
  expect(m.source).not.toHaveBeenCalled();expect(m.update).not.toHaveBeenCalled();
 });
 it('dedupes repeated scope/topic without writing and allows owner removal after public withdrawal',async()=>{
  const state={revision:1,entries:[{scope:'programme',programmeId,programmeName:'Exact programme',topic:'cutoff'}]};
  m.query.mockResolvedValue({_id:savedId,entityId:college,evidenceRequests:state});
  expect(await mutateOwnedEvidenceRequests(owner,{...input,expectedRevision:1})).toEqual(state);expect(m.update).not.toHaveBeenCalled();
  m.source.mockClear();m.exists.mockClear();
  expect(await mutateOwnedEvidenceRequests(owner,{...input,operation:'remove',expectedRevision:1})).toEqual({revision:2,entries:[]});
  expect(m.source).not.toHaveBeenCalled();expect(m.exists).not.toHaveBeenCalled();
  m.write.mockResolvedValueOnce({matchedCount:0});expect(await mutateOwnedEvidenceRequests(owner,{...input,operation:'remove',expectedRevision:1})).toBeNull();
 });
});
