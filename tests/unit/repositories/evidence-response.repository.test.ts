import {beforeEach,describe,it,expect,vi} from 'vitest';
import {Types} from 'mongoose';
const m=vi.hoisted(()=>({findOne:vi.fn(),find:vi.fn(),read:vi.fn(),list:vi.fn(),create:vi.fn(),update:vi.fn(),write:vi.fn(),connect:vi.fn(),select:vi.fn()}));
vi.mock('@/db/connect',()=>({connectToDatabase:m.connect}));
vi.mock('@/db/models/evidence-response.model',()=>({EvidenceResponse:{findOne:m.findOne,find:m.find,create:m.create,updateOne:m.update}}));
vi.mock('@/db/repositories/programme-comparison.repository',()=>({listProgrammeComparisonRecords:vi.fn()}));
vi.mock('@/services/programme-comparison.service',()=>({comparisonProgrammeRecord:vi.fn()}));
import {updateEvidenceResponse,readPublishedEvidenceResponses} from '@/db/repositories/evidence-response.repository';
import {safeEvidenceResponseContent,type EvidenceResponseScope} from '@/lib/evidence-response-scope';
const scope:EvidenceResponseScope={id:'a'.repeat(64),fingerprint:'b'.repeat(64),sourceId:'IR-E-U-0456',collegeId:'c'.repeat(24),collegeSlug:'iit-madras',programmeId:'d'.repeat(24),topic:'fees'};
const selection={collegeSlug:scope.collegeSlug,programmeId:scope.programmeId,topic:scope.topic};
const content={kind:'source_link',sourceUrl:'https://www.iitm.ac.in/fees.pdf',reviewedOn:'2026-12-25'} as const;
const snapshot=safeEvidenceResponseContent(content,scope)!;
const row={_id:scope.id,college:new Types.ObjectId(scope.collegeId),programme:new Types.ObjectId(scope.programmeId!),topic:scope.topic,revision:1,draft:snapshot};
beforeEach(()=>{vi.resetAllMocks();m.select.mockReturnThis();const readQuery={select:m.select,maxTimeMS:vi.fn().mockReturnThis(),lean:vi.fn().mockReturnThis(),exec:m.read};m.findOne.mockReturnValue(readQuery);const listQuery={select:m.select,limit:vi.fn().mockReturnThis(),maxTimeMS:vi.fn().mockReturnThis(),lean:vi.fn().mockReturnThis(),exec:m.list};m.find.mockReturnValue(listQuery);m.update.mockReturnValue({exec:m.write});m.write.mockResolvedValue({matchedCount:1});});
describe('separate response staging/publishing CAS and positive published projection',()=>{
 it('first stage uses deterministic scope ID, never writes published; subsequent stage updates draft only',async()=>{
  m.read.mockResolvedValueOnce(null);
  expect(await updateEvidenceResponse(scope,{operation:'stage',selection,expectedRevision:0,response:content})).toEqual({revision:1,draft:content,published:null});
  expect(m.create.mock.calls[0][0]).toMatchObject({_id:scope.id,revision:1,draft:snapshot});expect(m.create.mock.calls[0][0]).not.toHaveProperty('published');
  m.read.mockResolvedValueOnce(row);
  expect(await updateEvidenceResponse(scope,{operation:'stage',selection,expectedRevision:1,response:content})).toMatchObject({revision:2,published:null});
  expect(m.update.mock.calls[0][0]).toMatchObject({_id:scope.id,revision:1});expect(m.update.mock.calls[0][1]).toEqual({$set:{draft:snapshot},$inc:{revision:1}});
 });
 it('publish copies only exact saved draft and fails stale or changed fingerprint; withdrawal unsets publication',async()=>{
  m.read.mockResolvedValueOnce(row);expect(await updateEvidenceResponse(scope,{operation:'publish',selection,expectedRevision:1})).toMatchObject({published:content});
  expect(m.update.mock.calls[0][1]).toEqual({$set:{published:snapshot},$inc:{revision:1}});
  m.read.mockResolvedValueOnce({...row,draft:{...snapshot,fingerprint:'e'.repeat(64)}});expect(await updateEvidenceResponse(scope,{operation:'publish',selection,expectedRevision:1})).toBeNull();
  m.read.mockResolvedValueOnce({...row,revision:2});expect(await updateEvidenceResponse(scope,{operation:'publish',selection,expectedRevision:1})).toBeNull();
  m.read.mockResolvedValueOnce({...row,published:snapshot});expect(await updateEvidenceResponse(scope,{operation:'withdraw',selection,expectedRevision:1})).toMatchObject({published:null});
  expect(m.update.mock.calls[1][1]).toEqual({$unset:{published:1},$inc:{revision:1}});
 });
 it('owner read has no drafts or editor fields; checks scope fingerprint and exact scalar relation',async()=>{
  m.list.mockResolvedValueOnce([{...row,published:snapshot,draft:{...snapshot,sourceUrl:'https://iitm.ac.in/private-draft'}}]);
  const result=await readPublishedEvidenceResponses([scope]);expect(result.get(scope.id)).toEqual(content);
  expect(m.select).toHaveBeenCalledWith('_id college programme topic published');
  m.list.mockResolvedValueOnce([{...row,published:{...snapshot,sourceId:'forged'}}]);expect((await readPublishedEvidenceResponses([scope])).size).toBe(0);
  m.list.mockResolvedValueOnce([{...row,college:[row.college],published:snapshot}]);expect((await readPublishedEvidenceResponses([scope])).size).toBe(0);
 });
});
