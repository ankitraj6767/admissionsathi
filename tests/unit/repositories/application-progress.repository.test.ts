import {beforeEach,describe,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({find:vi.fn(),query:vi.fn(),update:vi.fn(),write:vi.fn(),source:vi.fn(),present:vi.fn(),connect:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:m.connect}));
vi.mock('@/db/models/system.model',()=>({SavedItem:{findOne:m.find,updateOne:m.update}}));
vi.mock('@/db/repositories/programme-comparison.repository',()=>({listProgrammeComparisonRecords:m.source}));
vi.mock('@/services/programme-comparison.service',()=>({comparisonProgrammeRecord:m.present}));
import {mutateOwnedApplicationProgress} from '@/db/repositories/application-progress.repository';
const owner='a'.repeat(24),savedId='b'.repeat(24),programmeId='c'.repeat(24),college='d'.repeat(24);
const input={operation:'save',savedId,programmeId,expectedRevision:0,status:'applied',submittedOn:'2026-12-25',followUpOn:''} as const;
beforeEach(()=>{
 vi.resetAllMocks();
 const chain={select:vi.fn().mockReturnThis(),maxTimeMS:vi.fn().mockReturnThis(),lean:vi.fn().mockReturnThis(),exec:m.query};
 m.find.mockReturnValue(chain);m.query.mockResolvedValue({_id:savedId,entityId:college});
 m.source.mockResolvedValue([{college}]);m.present.mockReturnValue({id:programmeId,programme:'Source exact programme'});
 m.update.mockReturnValue({exec:m.write});m.write.mockResolvedValue({matchedCount:1});
});
describe('owner and exact source guarded progress persistence',()=>{
 it('checks exact owner saved college and current public programme, then atomic revision guard',async()=>{
  expect(await mutateOwnedApplicationProgress(owner,input,new Date('2026-12-26T04:00:00Z'))).toMatchObject({revision:1,entries:[{programmeName:'Source exact programme'}]});
  expect(m.find).toHaveBeenCalledWith({_id:savedId,user:owner,entityType:'college'});
  expect(m.source).toHaveBeenCalledWith([programmeId]);
  expect(m.update).toHaveBeenCalledWith({_id:savedId,user:owner,entityType:'college',entityId:college,applicationProgress:{$exists:false}},{$set:{applicationProgress:expect.objectContaining({revision:1})}},{runValidators:true});
 });
 it('does not write for foreign, stale or mismatched programme',async()=>{
  m.query.mockResolvedValueOnce(null);expect(await mutateOwnedApplicationProgress(owner,input)).toBeNull();
  m.source.mockResolvedValueOnce([{college:'e'.repeat(24)}]);expect(await mutateOwnedApplicationProgress(owner,input)).toBeNull();
  m.query.mockResolvedValueOnce({_id:savedId,entityId:college,applicationProgress:{revision:1,entries:[]}});expect(await mutateOwnedApplicationProgress(owner,input)).toBeNull();
  m.present.mockReturnValueOnce(null);expect(await mutateOwnedApplicationProgress(owner,input)).toBeNull();
  expect(m.update).not.toHaveBeenCalled();
 });
 it('allows explicit removal of prior progress even when public programme is no longer available, without querying it',async()=>{
  m.query.mockResolvedValue({_id:savedId,entityId:college,applicationProgress:{revision:3,entries:[{programmeId,programmeName:'Old programme',status:'considering',submittedOn:'',followUpOn:''}]}});
  expect(await mutateOwnedApplicationProgress(owner,{operation:'remove',savedId,programmeId,expectedRevision:3})).toEqual({revision:4,entries:[]});
  expect(m.source).not.toHaveBeenCalled();expect(m.update.mock.calls[0][0]).toMatchObject({user:owner,'applicationProgress.revision':3});
  m.write.mockResolvedValueOnce({matchedCount:0});expect(await mutateOwnedApplicationProgress(owner,{operation:'remove',savedId,programmeId,expectedRevision:3})).toBeNull();
 });
});
