import {beforeEach,describe,it,expect,vi} from 'vitest';
const m=vi.hoisted(()=>({remove:vi.fn(),deleteOne:vi.fn(),exists:vi.fn(),exec:vi.fn(),lean:vi.fn(),existsExec:vi.fn(),connect:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:m.connect}));
vi.mock('@/db/models/system.model',()=>({SavedItem:{findOneAndDelete:m.remove,deleteOne:m.deleteOne,exists:m.exists}}));
import { takeOwnedSavedItem,deleteSavedItemByEntity } from '@/db/repositories/system.repository';
const owner='a'.repeat(24),saved='b'.repeat(24),college='c'.repeat(24);
beforeEach(()=>{
 vi.resetAllMocks();m.remove.mockReturnValue({lean:m.lean});m.lean.mockReturnValue({exec:m.exec});m.deleteOne.mockReturnValue({exec:m.exec});m.exists.mockReturnValue({maxTimeMS:vi.fn(()=>({exec:m.existsExec}))});
});
describe('private progress retention on unsave',()=>{
 it('atomically blocks user removal while progress remains without exposing any content',async()=>{
  m.exec.mockResolvedValueOnce(null);m.existsExec.mockResolvedValueOnce({_id:saved});
  await expect(takeOwnedSavedItem(owner,saved,true)).rejects.toThrow(/Remove programme progress/);
  expect(m.remove.mock.calls[0][0]).toMatchObject({_id:saved,user:owner,$or:[{applicationProgress:{$exists:false}},{'applicationProgress.entries':{$size:0}}]});
  m.exec.mockResolvedValueOnce({deletedCount:0});m.existsExec.mockResolvedValueOnce({_id:saved});
  await expect(deleteSavedItemByEntity(owner,'college',college,true)).rejects.toThrow(/Remove programme progress/);
  expect(m.deleteOne.mock.calls[0][0]).toMatchObject({user:owner,entityType:'college',entityId:college,$or:expect.any(Array)});
 });
 it('retains account-closure cleanup bypass and never leaks foreign existence',async()=>{
  m.exec.mockResolvedValueOnce({entityType:'college',entityId:college});
  expect(await takeOwnedSavedItem(owner,saved)).toEqual({entityType:'college',entityId:college});
  expect(m.remove.mock.calls[0][0]).toEqual({_id:saved,user:owner});
  m.exec.mockResolvedValueOnce(null);m.existsExec.mockResolvedValueOnce(null);
  expect(await takeOwnedSavedItem(owner,saved,true)).toBeNull();
  expect(m.exists).toHaveBeenCalledWith({_id:saved,user:owner});
 });
});
